import assert from 'node:assert/strict';
import test from 'node:test';
import { supabaseAdapter, supabaseSelected, supabaseUnavailableData } from '../lib/store/supabase.js';
import { firestoreEnabled } from '../lib/store/firestore.js';

function fakeSupabase() {
  let state = null;
  const selections = [];
  return {
    from() {
      const query = {
        select(columns) { selections.push(columns); this.columns = columns; return this; },
        eq() { return this; },
        async maybeSingle() {
          const data = state && structuredClone(state);
          return { data: this.columns === 'revision' && data ? { revision: data.revision } : data, error: null };
        }
      };
      return query;
    },
    selections,
    async rpc(name, args) {
      if (name === 'sp_save_state') {
        if (state) return { data: false, error: null };
        state = { payload: structuredClone(args.p_payload), revision: 1, updated_at: new Date().toISOString() };
        return { data: true, error: null };
      }
      if (name === 'sp_commit_state') {
        if (!state || JSON.stringify(state.payload) !== JSON.stringify(args.p_before)) return { data: false, error: null };
        state = { ...state, payload: structuredClone(args.p_after), revision: state.revision + 1 };
        return { data: true, error: null };
      }
      if (name === 'sp_replace_state') {
        state = { payload: structuredClone(args.p_payload), revision: (state?.revision || 0) + 1, updated_at: new Date().toISOString() };
        return { data: null, error: null };
      }
      throw new Error(`Unknown RPC: ${name}`);
    },
    replaceExternally(payload) {
      state = { payload: structuredClone(payload), revision: (state?.revision || 0) + 1, updated_at: new Date().toISOString() };
    }
  };
}

test('Supabase adapter initializes once and commits snapshots atomically', async () => {
  const client = fakeSupabase(), adapter = supabaseAdapter(client);
  const initial = { products: [{ id: 'p1', title: 'Old' }] };
  assert.equal(await adapter.saveAll(initial), true);
  assert.deepEqual(await adapter.load(), initial);

  const updated = { products: [{ id: 'p1', title: 'New' }] };
  assert.equal(await adapter.commit(initial, updated), 1);
  assert.deepEqual(await adapter.load(), updated);
  assert.equal(await adapter.saveAll(initial), false);
});

test('Supabase adapter rejects stale writes and polls remote revisions', async () => {
  const client = fakeSupabase(), adapter = supabaseAdapter(client);
  const initial = { users: [{ id: 'u1', role: 'user' }] };
  await adapter.saveAll(initial);
  await adapter.load();
  client.replaceExternally({ users: [{ id: 'u1', role: 'admin' }] });

  assert.deepEqual(await adapter.poll(), { users: [{ id: 'u1', role: 'admin' }] });
  await assert.rejects(adapter.commit(initial, { users: [] }), /berubah di proses lain/i);
});

test('Supabase adapter checks the revision without downloading an unchanged payload', async () => {
  const client = fakeSupabase(), adapter = supabaseAdapter(client);
  await adapter.saveAll({ products: [{ id: 'p1' }] });
  await adapter.load();
  client.selections.length = 0;

  assert.equal(await adapter.poll(), null);
  assert.deepEqual(client.selections, ['revision']);
});

test('configured Supabase stays primary unless local storage is explicitly selected', () => {
  const previous = {
    store: process.env.DATA_STORE,
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY
  };
  try {
    delete process.env.DATA_STORE;
    process.env.SUPABASE_URL = 'https://project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
    assert.equal(supabaseSelected(), true);
    process.env.DATA_STORE = 'firestore';
    assert.equal(supabaseSelected(), true);
    process.env.DATA_STORE = 'local';
    assert.equal(supabaseSelected(), false);
  } finally {
    for (const [key, value] of Object.entries({ DATA_STORE: previous.store, SUPABASE_URL: previous.url, SUPABASE_SERVICE_ROLE_KEY: previous.key })) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test('Firebase credentials do not activate Firestore when Supabase is configured', () => {
  const previous = {
    store: process.env.DATA_STORE,
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
    firebase: process.env.FIREBASE_SERVICE_ACCOUNT_FILE
  };
  try {
    process.env.DATA_STORE = 'supabase';
    process.env.SUPABASE_URL = 'https://project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
    process.env.FIREBASE_SERVICE_ACCOUNT_FILE = '/unused/service-account.json';
    assert.equal(firestoreEnabled(), false);
    delete process.env.DATA_STORE;
    assert.equal(firestoreEnabled(), false);
    process.env.DATA_STORE = 'firestore';
    assert.equal(firestoreEnabled(), false);
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.equal(firestoreEnabled(), true);
  } finally {
    for (const [key, value] of Object.entries({
      DATA_STORE: previous.store,
      SUPABASE_URL: previous.url,
      SUPABASE_SERVICE_ROLE_KEY: previous.key,
      FIREBASE_SERVICE_ACCOUNT_FILE: previous.firebase
    })) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test('Supabase outage fallback never exposes seeded or legacy catalog data', () => {
  const data = supabaseUnavailableData();
  assert.deepEqual(data.products, []);
  assert.deepEqual(data.users, []);
  assert.deepEqual(data.badges, []);
  assert.deepEqual(data.infos, []);
  assert.deepEqual(data.testimonials, []);
  assert.equal(data.home.popup.active, false);
  assert.equal(data.privacy, '');
});
