// Hapus database lokal; data awal dibuat ulang otomatis saat server berjalan.
import fs from 'node:fs'; import path from 'node:path';
const f = path.resolve(process.env.DATA_DIR || './data', 'db.json');
if (fs.existsSync(f)) { fs.renameSync(f, f + '.bak-' + Date.now()); console.log('Database lama dicadangkan, data awal akan dibuat ulang.'); } else console.log('Belum ada database.');
