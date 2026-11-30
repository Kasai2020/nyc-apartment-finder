/**
 * Restore full photoSources from se-recs.json (unit extracts), keyed by StreetEasy path.
 * Does NOT truncate to curated subset.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LISTINGS = join(ROOT, 'src/data/listings.json');
const RECS = 'C:/Users/Isaac/AppData/Local/Temp/se-recs.json';

const listings = JSON.parse(readFileSync(LISTINGS, 'utf8')) as {
  id: string;
  streetEasyUrl: string;
  photoSources?: string[];
}[];
const recs = existsSync(RECS) ? JSON.parse(readFileSync(RECS, 'utf8')) : {};

// Also include any unit-*.json temps
import { readdirSync } from 'node:fs';
const tempDir = 'C:/Users/Isaac/AppData/Local/Temp';
for (const f of readdirSync(tempDir).filter((x) => /^unit-.*\.json$/.test(x))) {
  try {
    const r = JSON.parse(readFileSync(join(tempDir, f), 'utf8'));
    if (r.url && r.ids?.length) {
      const path = new URL(r.url).pathname.replace(/\/$/, '');
      recs[path] = r;
    }
  } catch {
    /* skip */
  }
}

let n = 0;
for (const l of listings) {
  try {
    const path = new URL(l.streetEasyUrl).pathname.replace(/\/$/, '');
    const rec = recs[path];
    if (!rec?.ids?.length) continue;
    const next = rec.ids.map((hid: string) => `https://photos.zillowstatic.com/fp/${hid}-full.webp`);
    if (JSON.stringify(next) !== JSON.stringify(l.photoSources)) {
      l.photoSources = next;
      n++;
      console.log('restored', l.id, next.length);
    }
  } catch {
    /* skip */
  }
}
writeFileSync(LISTINGS, JSON.stringify(listings, null, 2) + '\n');
console.log(`Updated ${n} listings`);
