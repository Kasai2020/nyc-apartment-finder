/**
 * Writes a walking + subway commute snapshot into every listing in
 * src/data/listings.json, using the same router the app uses at runtime.
 * Re-run after regenerating stations.json or adding listings.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeCommute } from '../src/lib/commute';
import type { Listing } from '../src/types';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = join(ROOT, 'src/data/listings.json');

const listings: Listing[] = JSON.parse(readFileSync(FILE, 'utf8'));
for (const l of listings) {
  const c = computeCommute({ lat: l.lat, lng: l.lng });
  l.commute = {
    me: { minutes: c.me.minutes, label: c.me.label },
    gf: { minutes: c.gf.minutes, label: c.gf.label },
  };
  console.log(`${l.id.padEnd(16)} me ${String(c.me.minutes).padStart(2)}m  gf ${String(c.gf.minutes).padStart(2)}m  combined ${c.combinedMin}m  ${c.weeklyHours}h/wk`);
}
writeFileSync(FILE, JSON.stringify(listings, null, 2) + '\n');
console.log(`\nUpdated ${listings.length} listings.`);
