import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST_DIR = join(process.cwd(), 'dist');
const LIMIT_BYTES = 250 * 1024; // NFR-01: <= 250 KB gzip

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walk(full));
    } else if (/\.(html|js|css)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

const files = walk(DIST_DIR).filter((f) => !f.endsWith('sw.js') && !f.includes('workbox-'));
let totalRaw = 0;
let totalGzip = 0;

console.log('Presupuesto de bundle (NFR-01 <= 250 KB gzip):');
for (const file of files.sort()) {
  const buf = readFileSync(file);
  const gz = gzipSync(buf, { level: 9 }).byteLength;
  totalRaw += buf.byteLength;
  totalGzip += gz;
  const rel = file.slice(DIST_DIR.length + 1);
  console.log(
    `  - ${rel}: ${(buf.byteLength / 1024).toFixed(1)} KB raw | ${(gz / 1024).toFixed(1)} KB gzip`,
  );
}

console.log(
  `TOTAL inicial: ${(totalRaw / 1024).toFixed(1)} KB raw | ${(totalGzip / 1024).toFixed(1)} KB gzip`,
);

if (totalGzip > LIMIT_BYTES) {
  console.error(
    `ERROR: El bundle supera NFR-01 (${(totalGzip / 1024).toFixed(1)} KB > 250.0 KB gzip).`,
  );
  process.exit(1);
}

console.log('OK: Bundle dentro del presupuesto NFR-01.');
