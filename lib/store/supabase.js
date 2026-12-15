import 'server-only';
import { createClient } from '@supabase/supabase-js';
import WebSocket from 'ws';
import { seedData } from '../seed.js';

let cachedClient;
export const SUPABASE_MEDIA_BUCKET = 'sobat-media';

export function supabaseSelected() {
  return process.env.DATA_STORE !== 'local' && (supabaseConfigured() || process.env.DATA_STORE === 'supabase');
}

export function supabaseConfigured() {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function supabaseUnavailableData() {
  const data = seedData({ includeDemo: false });
  data.users = [];
  data.badges = [];
  data.badgeClaims = [];
  data.avatarCatalog = [];
  data.privacy = '';
  data.home.popup.active = false;
  return data;
}

export function getSupabaseClient() {
  if (!supabaseConfigured()) throw new Error('Supabase belum dikonfigurasi. Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di environment server.');
  return cachedClient ||= createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    realtime: { transport: WebSocket }
  });
}

function throwIfError(error) {
  if (error) throw new Error(`Supabase: ${error.message || 'operasi gagal'}`, { cause: error });
}

export function supabaseAdapter(client) {
  const db = () => client ||= getSupabaseClient();
  let revision = null;
  const stateQuery = () => db().from('sp_app_state').select('payload, revision, updated_at').eq('id', 1).maybeSingle();
  const revisionQuery = () => db().from('sp_app_state').select('revision').eq('id', 1).maybeSingle();
  const load = async () => {
    const { data, error } = await stateQuery();
    throwIfError(error);
    revision = data?.revision ?? null;
    return data?.payload ? structuredClone(data.payload) : null;
  };

  return {
    kind: 'supabase',
    load,
    async saveAll(data) {
      const { data: inserted, error } = await db().rpc('sp_save_state', { p_payload: data });
      throwIfError(error);
      revision = null;
      return inserted === true;
    },
    async replaceAll(data) {
      const { error } = await db().rpc('sp_replace_state', { p_payload: data });
      throwIfError(error);
      revision = null;
    },
    async commit(before, after) {
      const { data, error } = await db().rpc('sp_commit_state', { p_before: before, p_after: after });
      throwIfError(error);
      if (data !== true) throw new Error('Data Supabase berubah di proses lain. Muat ulang lalu coba lagi.');
      revision = null;
      return 1;
    },
    async poll() {
      const { data, error } = await revisionQuery();
      throwIfError(error);
      if ((data?.revision ?? null) === revision) return null;
      return load();
    },
    async status() {
      const { data, error } = await stateQuery();
      throwIfError(error);
      revision = data?.revision ?? null;
      return { configured: true, connected: true, hasData: !!data?.payload, revision };
    }
  };
}