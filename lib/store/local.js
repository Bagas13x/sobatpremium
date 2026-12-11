import fs from 'node:fs';
import path from 'node:path';
// Penyimpanan cadangan: satu file JSON (dipakai bila Firebase Admin belum dikonfigurasi).
export function localAdapter() {
  const DIR = path.resolve(process.env.DATA_DIR || './data'), FILE = path.join(DIR, 'db.json');
  const ephemeral = !!(process.env.VERCEL || process.env.VERCEL_ENV || process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const memory = globalThis.__spLocalStore ||= { data: null };
  let mtime = 0;
  const write = d => {
    if (ephemeral) { memory.data = structuredClone(d); return; }
    fs.mkdirSync(DIR, { recursive: true }); const tmp = FILE + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(d)); fs.renameSync(tmp, FILE); mtime = fs.statSync(FILE).mtimeMs;
  };
  return {
    kind: ephemeral ? 'memory' : 'local',
    async load() { if (ephemeral) return memory.data ? structuredClone(memory.data) : null; if (!fs.existsSync(FILE)) return null; mtime = fs.statSync(FILE).mtimeMs; return JSON.parse(fs.readFileSync(FILE, 'utf8')); },
    async saveAll(d) { write(d); },
    async commit(before, after) { write(after); },
    // muat ulang bila file diubah dari luar (mis. npm run reset-admin)
    poll() { if (ephemeral) return null; try { const m = fs.statSync(FILE).mtimeMs; if (m !== mtime) { mtime = m; return JSON.parse(fs.readFileSync(FILE, 'utf8')); } } catch { } return null; }
  };
}
