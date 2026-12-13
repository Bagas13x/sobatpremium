import { firestoreAdapter } from '../lib/store/firestore.js';
import { getSupabaseClient, supabaseAdapter, SUPABASE_MEDIA_BUCKET } from '../lib/store/supabase.js';

const overwrite = process.argv.includes('--overwrite');
const target = supabaseAdapter();
const existing = await target.load();
if (existing && !overwrite) throw new Error('Supabase sudah berisi data. Tambahkan --overwrite hanya jika data Firebase harus menggantikan snapshot Supabase.');

const source = firestoreAdapter();
const data = await source.load();
if (!data) throw new Error('Data Firestore sumber tidak ditemukan. Migrasi dibatalkan.');

const targets = await source.mediaTargets();
const sourceStore = targets.find(store => store.active) || targets[0];
if (!sourceStore) throw new Error('Tidak dapat menentukan sumber media Firestore.');

const mediaSnapshot = await sourceStore.fs.collection('media').get();
const supabase = getSupabaseClient();
for (const media of mediaSnapshot.docs) {
  const meta = media.data();
  const chunks = await media.ref.collection('chunks').orderBy('i').get();
  if (chunks.size !== meta.chunks) throw new Error(`Media ${media.id} tidak lengkap; snapshot Supabase tidak diganti.`);
  const buffer = Buffer.from(chunks.docs.map(chunk => chunk.data().d).join(''), 'base64');
  if (buffer.length !== meta.size) throw new Error(`Ukuran media ${media.id} tidak cocok; snapshot Supabase tidak diganti.`);
  const { error } = await supabase.storage.from(SUPABASE_MEDIA_BUCKET).upload(media.id, buffer, { contentType: meta.mime, upsert: true });
  if (error) throw new Error(`Gagal memindahkan media ${media.id}: ${error.message}`);
}

if (existing) await target.replaceAll(data);
else if (!await target.saveAll(data)) throw new Error('Snapshot Supabase dibuat proses lain. Tidak ada data yang ditimpa.');
const records = Object.values(data).reduce((count, value) => count + (Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.keys(value).length : 1), 0);
console.log(`Migrasi selesai: ${records} entri aplikasi dan ${mediaSnapshot.size} file media dipindahkan.`);