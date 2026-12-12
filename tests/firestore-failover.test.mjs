import assert from 'node:assert/strict';
import test from 'node:test';
import { firestoreAdapter } from '../lib/store/firestore.js';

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
  async get() { return new Snapshot(this, this.store.data.get(this.path)); }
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
  constructor() { this.data = new Map(); this.denyWrites = false; this.transactionQueue = Promise.resolve(); }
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

test('replicas stay equal and switch active stores on either store quota', async () => {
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
  after.products[0].title = 'Rejected while replica is full';
  await assert.rejects(adapter.commit(before, after), /Firestore 1 dan 2 tidak bisa disinkronkan/);
  assert.equal(primary.data.get('products/p1').title, 'First update');
  assert.equal(fallback.data.get('products/p1').title, 'First update');
  fallback.denyWrites = false;

  primary.denyWrites = true;
  before = await adapter.load();
  after = structuredClone(before);
  after.products[0].title = 'Rejected while primary is full';
  await assert.rejects(adapter.commit(before, after), /Firestore 1 dan 2 tidak bisa disinkronkan/);
  assert.equal(fallback.data.get('products/p1').title, 'First update');
  assert.equal(fallback.data.get('_sp_system/failover').active, 'fallback');

  primary.denyWrites = false;
  before = await adapter.load();
  after = structuredClone(before);
  after.products[0].title = 'Written on fallback and mirrored';
  await adapter.commit(before, after);
  assert.equal(primary.data.get('products/p1').title, 'Written on fallback and mirrored');
  assert.equal(fallback.data.get('products/p1').title, 'Written on fallback and mirrored');

  fallback.denyWrites = true;
  before = await adapter.load();
  after = structuredClone(before);
  after.products[0].title = 'Rejected while fallback is full';
  await assert.rejects(adapter.commit(before, after), /Firestore 1 dan 2 tidak bisa disinkronkan/);
  assert.equal(primary.data.get('products/p1').title, 'Written on fallback and mirrored');
  assert.equal(fallback.data.get('products/p1').title, 'Written on fallback and mirrored');
  assert.equal(primary.data.get('_sp_system/failover').active, 'primary');

  fallback.denyWrites = false;
  before = await adapter.load();
  after = structuredClone(before);
  after.products[0].title = 'Both stores healthy again';
  await adapter.commit(before, after);
  assert.equal(primary.data.get('products/p1').title, 'Both stores healthy again');
  assert.equal(fallback.data.get('products/p1').title, 'Both stores healthy again');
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
