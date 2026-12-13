import assert from 'node:assert/strict';
import test from 'node:test';
import { firestoreAdapter } from '../lib/store/firestore.js';
import { FIRESTORE_MEDIA_CHUNK, MAX_IMAGE_UPLOAD_BYTES } from '../lib/media-config.js';

class Snapshot {
  constructor(ref, data) {
    this.id = ref.id;
    this.ref = ref;
    this.exists = data !== undefined;
    this.value = data;
    this.size = 0;
  }
  data() { return this.value && structuredClone(this.value); }
}

class DocumentRef {
  constructor(store, path) { this.store = store; this.path = path; this.id = path.split('/').at(-1); }
  collection(name) { return new CollectionRef(this.store, `${this.path}/${name}`); }
  async get() { this.store.assertReadable(); return new Snapshot(this, this.store.data.get(this.path)); }
  async set(data, options = {}) {
    this.store.assertWritable();
    const value = options.merge ? { ...(this.store.data.get(this.path) || {}), ...data } : data;
    this.store.data.set(this.path, structuredClone(value));
  }
  async delete() { this.store.assertWritable(); this.store.data.delete(this.path); }
  onSnapshot() { return () => {}; }
}

class CollectionRef {
  constructor(store, path) { this.store = store; this.path = path; }
  doc(id) { return new DocumentRef(this.store, `${this.path}/${id}`); }
  async get() {
    this.store.assertReadable();
    const prefix = `${this.path}/`;
    const docs = [...this.store.data.entries()]
      .filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes('/'))
      .map(([path, value]) => new Snapshot(new DocumentRef(this.store, path), value));
    const result = { docs, size: docs.length };
    return result;
  }
  onSnapshot() { return () => {}; }
}

class FakeStore {
  constructor() { this.data = new Map(); this.denyReads = false; this.denyWrites = false; this.transactionQueue = Promise.resolve(); }
  collection(name) { return new CollectionRef(this, name); }
  async runTransaction(work) {
    const previous = this.transactionQueue;
    let release;
    this.transactionQueue = new Promise(resolve => { release = resolve; });
    await previous;
    try {
      const actions = [];
      const tx = {
        get: ref => ref.get(),
        set: (ref, data, options) => { actions.push(() => ref.set(data, options)); },
        delete: ref => { actions.push(() => ref.delete()); }
      };
      const result = await work(tx);
      this.assertWritable();
      const before = new Map(this.data);
      try { for (const action of actions) await action(); }
      catch (error) { this.data = before; throw error; }
      return result;
    } finally { release(); }
  }
  assertWritable() {
    if (this.denyWrites) throw Object.assign(new Error('RESOURCE_EXHAUSTED: Quota exceeded'), { code: 8 });
  }
  assertReadable() {
    if (this.denyReads) throw Object.assign(new Error('RESOURCE_EXHAUSTED: Quota exceeded'), { code: 8 });
  }
  batch() {
    const actions = [];
    return {
      set: (ref, data, options) => { actions.push(() => ref.set(data, options)); },
      delete: ref => { actions.push(() => ref.delete()); },
      commit: async () => {
        this.assertWritable();
        const before = new Map(this.data);
        try { for (const action of actions) await action(); }
        catch (error) { this.data = before; throw error; }
      }
    };
  }
}

test('compressed image target fits in one Firestore media chunk', () => {
  const base64Bytes = Math.ceil(MAX_IMAGE_UPLOAD_BYTES / 3) * 4;
  assert.ok(base64Bytes <= FIRESTORE_MEDIA_CHUNK);
});

test('healthy replica accepts writes while another store is quota-limited and later recovers', async () => {
  const primary = new FakeStore(), fallback = new FakeStore();
  primary.data.set('site/meta', { value: 1 });
  primary.data.set('products/p1', { id: 'p1', title: 'Old', createdAt: 1 });
  const adapter = firestoreAdapter(async () => primary, async () => fallback);

  let before = await adapter.load();
  assert.equal(fallback.data.get('products/p1').title, 'Old');

  let after = structuredClone(before);
  after.products[0].title = 'First update';
  await adapter.commit(before, after);
  assert.equal(primary.data.get('products/p1').title, 'First update');
  assert.equal(fallback.data.get('products/p1').title, 'First update');

  fallback.denyWrites = true;
  before = await adapter.load();
  after = structuredClone(before);
  after.products[0].title = 'Primary continues while replica is full';
  await adapter.commit(before, after);
  assert.equal(primary.data.get('products/p1').title, 'Primary continues while replica is full');
  assert.equal(fallback.data.get('products/p1').title, 'First update');
  fallback.denyWrites = false;

  primary.denyWrites = true;
  before = await adapter.load();
  after = structuredClone(before);
  after.products[0].title = 'Fallback continues while primary is full';
  await adapter.commit(before, after);
  assert.equal(fallback.data.get('products/p1').title, 'Fallback continues while primary is full');
  assert.equal(fallback.data.get('_sp_system/failover').active, 'fallback');

  primary.denyWrites = false;
  before = await adapter.load();
  assert.equal(fallback.data.get('products/p1').title, before.products[0].title);
  after = structuredClone(before);
  after.products[0].title = 'Written after primary recovers';
  await adapter.commit(before, after);
  assert.equal(primary.data.get('products/p1').title, 'Written after primary recovers');
  assert.equal(fallback.data.get('products/p1').title, 'Written after primary recovers');

  fallback.denyWrites = true;
  before = await adapter.load();
  after = structuredClone(before);
  after.products[0].title = 'Primary continues while fallback is full';
  await adapter.commit(before, after);
  assert.equal(primary.data.get('products/p1').title, 'Primary continues while fallback is full');
  assert.equal(fallback.data.get('products/p1').title, 'Written after primary recovers');
  assert.equal(primary.data.get('_sp_system/failover').active, 'primary');

  fallback.denyWrites = false;
  before = await adapter.load();
  after = structuredClone(before);
  after.products[0].title = 'Both stores healthy again';
  await adapter.commit(before, after);
  assert.equal(primary.data.get('products/p1').title, 'Both stores healthy again');
  assert.equal(fallback.data.get('products/p1').title, 'Both stores healthy again');
});

test('three configured stores stay synchronized and fail over past a full primary', async () => {
  const primary = new FakeStore(), fallback = new FakeStore(), third = new FakeStore();
  primary.data.set('site/meta', { value: 1 });
  primary.data.set('products/p1', { id: 'p1', title: 'Old', createdAt: 1 });
  const adapter = firestoreAdapter(async () => primary, async () => fallback, async () => third);

  let before = await adapter.load();
  assert.equal(fallback.data.get('products/p1').title, 'Old');
  assert.equal(third.data.get('products/p1').title, 'Old');

  primary.denyWrites = true;
  const after = structuredClone(before);
  after.products[0].title = 'Written to healthy stores';
  await adapter.commit(before, after);
  assert.equal(primary.data.get('products/p1').title, 'Old');
  assert.equal(fallback.data.get('products/p1').title, 'Written to healthy stores');
  assert.equal(third.data.get('products/p1').title, 'Written to healthy stores');

  fallback.denyWrites = true;
  third.denyWrites = true;
  let latest = await adapter.load();
  const rejected = structuredClone(latest);
  rejected.products[0].title = 'All stores full';
  await assert.rejects(adapter.commit(latest, rejected), /quota|Penyimpanan baru saja beralih/i);

  third.denyWrites = false;
  latest = await adapter.load();
  assert.equal(latest.products[0].title, 'Written to healthy stores');
  const recovered = structuredClone(latest);
  recovered.products[0].title = 'Third store recovered';
  await adapter.commit(latest, recovered);
  assert.equal(third.data.get('products/p1').title, 'Third store recovered');

  primary.denyWrites = false;
  fallback.denyWrites = false;
  const now = Date.now;
  Date.now = () => now() + 6 * 60_000;
  try { before = await adapter.load(); }
  finally { Date.now = now; }
  assert.equal(primary.data.get('products/p1').title, 'Third store recovered');
  assert.equal(fallback.data.get('products/p1').title, 'Third store recovered');
  assert.deepEqual(adapter.status().map(store => store.configured), [true, true, true]);
});

test('a newly configured third store is bootstrapped even when older replicas are marked ready', async () => {
  const primary = new FakeStore(), fallback = new FakeStore(), third = new FakeStore();
  primary.data.set('site/meta', { value: 1 });
  primary.data.set('products/p1', { id: 'p1', title: 'Latest primary data', createdAt: 1 });

  const twoStores = firestoreAdapter(async () => primary, async () => fallback);
  await twoStores.load();
  assert.equal(fallback.data.get('products/p1').title, 'Latest primary data');

  const threeStores = firestoreAdapter(async () => primary, async () => fallback, async () => third);
  await threeStores.load();
  assert.equal(third.data.get('products/p1')?.title, 'Latest primary data');
});

test('reads switch to a synchronized replica when the primary read quota is exhausted', async () => {
  const primary = new FakeStore(), fallback = new FakeStore();
  primary.data.set('site/meta', { value: 1 });
  primary.data.set('products/p1', { id: 'p1', title: 'Latest primary data', createdAt: 1 });
  const adapter = firestoreAdapter(async () => primary, async () => fallback);
  await adapter.load();

  primary.denyReads = true;
  const data = await adapter.load();
  assert.equal(data.products[0].title, 'Latest primary data');
  assert.equal(fallback.data.get('_sp_system/failover').active, 'fallback');
  assert.equal(adapter.status().find(store => store.role === 'fallback').active, true);
});

test('manual Firebase process repairs replicas from primary without losing primary data', async () => {
  const primary = new FakeStore(), fallback = new FakeStore(), third = new FakeStore();
  primary.data.set('site/meta', { value: 1 });
  primary.data.set('products/p1', { id: 'p1', title: 'Primary is canonical', createdAt: 1 });
  const adapter = firestoreAdapter(async () => primary, async () => fallback, async () => third);
  await adapter.load();
  fallback.data.set('products/p1', { id: 'p1', title: 'Stale replica', createdAt: 1 });

  const result = await adapter.processFirebase();
  assert.equal(result.outcome, 'synced');
  assert.equal(primary.data.get('products/p1').title, 'Primary is canonical');
  assert.equal(fallback.data.get('products/p1').title, 'Primary is canonical');
  assert.equal(third.data.get('products/p1').title, 'Primary is canonical');
  assert.equal(result.projects.find(store => store.role === 'primary').active, true);
});

test('manual Firebase process refuses an unsynced fallback when primary quota is exhausted', async () => {
  const primary = new FakeStore(), fallback = new FakeStore();
  primary.data.set('site/meta', { value: 1 });
  primary.data.set('products/p1', { id: 'p1', title: 'Keep canonical data', createdAt: 1 });
  const adapter = firestoreAdapter(async () => primary, async () => fallback);
  await adapter.load();
  primary.denyReads = true;

  const result = await adapter.processFirebase();
  assert.equal(result.outcome, 'primary-quota');
  assert.equal(fallback.data.get('products/p1').title, 'Keep canonical data');
  assert.equal(result.projects.find(store => store.role === 'fallback').active, true);
});

test('manual Firebase process restores synchronized replica markers after a fresh adapter starts', async () => {
  const primary = new FakeStore(), fallback = new FakeStore();
  primary.data.set('site/meta', { value: 1 });
  primary.data.set('products/p1', { id: 'p1', title: 'Canonical snapshot', createdAt: 1 });
  const firstProcess = firestoreAdapter(async () => primary, async () => fallback);
  await firstProcess.load();

  primary.denyReads = true;
  const restartedProcess = firestoreAdapter(async () => primary, async () => fallback);
  const result = await restartedProcess.processFirebase();

  assert.equal(result.outcome, 'primary-quota');
  assert.equal(fallback.data.get('products/p1').title, 'Canonical snapshot');
  assert.equal(result.projects.find(store => store.role === 'fallback').active, true);
});

test('concurrent adapter instances cannot split replica writes', async () => {
  const primary = new FakeStore(), fallback = new FakeStore();
  primary.data.set('site/meta', { value: 1 });
  primary.data.set('products/p1', { id: 'p1', title: 'Old', createdAt: 1 });
  const first = firestoreAdapter(async () => primary, async () => fallback);
  const second = firestoreAdapter(async () => primary, async () => fallback);
  await first.load();
  await second.load();

  const beforeFirst = await first.load(), beforeSecond = await second.load();
  const afterFirst = structuredClone(beforeFirst), afterSecond = structuredClone(beforeSecond);
  afterFirst.products[0].title = 'First writer';
  afterSecond.products[0].title = 'Second writer';
  const results = await Promise.allSettled([
    first.commit(beforeFirst, afterFirst),
    second.commit(beforeSecond, afterSecond)
  ]);

  assert.ok(results.every(result => result.status === 'fulfilled'));
  assert.equal(primary.data.get('products/p1').title, fallback.data.get('products/p1').title);
});
