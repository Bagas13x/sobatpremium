import { seedData } from '../lib/seed.js';
import { supabaseAdapter } from '../lib/store/supabase.js';

const store = supabaseAdapter();
const status = await store.status();
if (status.hasData) throw new Error('Snapshot Supabase sudah ada; seed dibatalkan agar data tidak tertimpa.');

const data = seedData({ includeDemo: false });
if (!await store.saveAll(data)) throw new Error('Snapshot Supabase dibuat proses lain; seed dibatalkan.');

console.log('Supabase siap dengan data dasar produksi dan akun admin. Data Firebase tidak disalin.');