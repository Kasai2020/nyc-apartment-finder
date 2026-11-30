/**
 * Restore full photoSources from se-recs, demote false CLIP floorplans via white-bg heuristic.
 *   npx tsx scripts/fix-photo-classes.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as jpeg from 'jpeg-js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLASSES = join(ROOT, 'scripts/photo-classes.json');
const IMAGES = join(ROOT, 'public/images');
const RECS = 'C:/Users/Isaac/AppData/Local/Temp/se-recs.json';
const LISTINGS = join(ROOT, 'src/data/listings.json');

function whiteRatio(abs: string): number {
  const d = jpeg.decode(readFileSync(abs), { maxMemoryUsageInMB: 64, useTArray: true });
  const { width: w, height: h, data } = d;
  const step = Math.max(1, Math.floor(Math.min(w, h) / 48));
  let n = 0;
  let white = 0;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4;
      const bright = (data[i] + data[i + 1] + data[i + 2]) / 3;
      const max = Math.max(data[i], data[i + 1], data[i + 2]);
      const min = Math.min(data[i], data[i + 1], data[i + 2]);
      const sat = max === 0 ? 0 : (max - min) / max;
      n++;
      if (bright > 220 && sat < 0.15) white++;
    }
  }
  return n ? white / n : 0;
}

const classes = JSON.parse(readFileSync(CLASSES, 'utf8')) as Record<string, Record<string, string>>;
const listings = JSON.parse(readFileSync(LISTINGS, 'utf8')) as {
  id: string;
  streetEasyUrl: string;
  photoSources?: string[];
}[];
const recs = JSON.parse(readFileSync(RECS, 'utf8')) as Record<
  string,
  { ids?: string[]; labels?: string[] }
>;

let restored = 0;
for (const l of listings) {
  try {
    const path = new URL(l.streetEasyUrl).pathname.replace(/\/$/, '');
    const rec = recs[path];
    if (!rec?.ids?.length) continue;
    l.photoSources = rec.ids.map((hid) => `https://photos.zillowstatic.com/fp/${hid}-full.webp`);
    restored++;
  } catch {
    /* skip */
  }
}
writeFileSync(LISTINGS, JSON.stringify(listings, null, 2) + '\n');
console.log('Restored photoSources for', restored, 'listings');

const seFp = new Map<string, Set<string>>();
for (const l of listings) {
  try {
    const path = new URL(l.streetEasyUrl).pathname.replace(/\/$/, '');
    const rec = recs[path];
    if (!rec?.ids || !rec.labels) continue;
    const set = new Set<string>();
    rec.labels.forEach((lab, i) => {
      if (/floor\s*plan/i.test(lab)) set.add(String(i + 1));
    });
    if (set.size) seFp.set(l.id, set);
  } catch {
    /* skip */
  }
}

let demoted = 0;
let promoted = 0;
for (const [id, map] of Object.entries(classes)) {
  for (const num of Object.keys(map)) {
    const abs = join(IMAGES, id, `${num}.jpg`);
    if (!existsSync(abs)) continue;
    const wr = whiteRatio(abs);
    const isSe = seFp.get(id)?.has(num);
    if (map[num] === 'floorplan' && !isSe && wr < 0.45) {
      map[num] = 'unit';
      demoted++;
    } else if (map[num] !== 'floorplan' && (isSe || wr > 0.72)) {
      map[num] = 'floorplan';
      promoted++;
    }
  }
}
writeFileSync(CLASSES, JSON.stringify(classes, null, 2) + '\n');
console.log('Demoted false floorplans:', demoted, '| Promoted real ones:', promoted);
console.log(
  'atelier floorplans:',
  Object.entries(classes['atelier-williamsburg'] || {})
    .filter(([, k]) => k === 'floorplan')
    .map(([n]) => n)
    .join(','),
);
console.log(
  '1n4th floorplans:',
  Object.entries(classes['1n4th'] || {})
    .filter(([, k]) => k === 'floorplan')
    .map(([n]) => n)
    .join(','),
);
