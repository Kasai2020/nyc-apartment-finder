/**
 * Zero-shot CLIP classification of local listing photos → scripts/photo-classes.json
 * Floor plans are cross-checked with a white-background heuristic + StreetEasy labels.
 *
 *   npx tsx scripts/classify-photos.ts
 *   npx tsx scripts/classify-photos.ts --force
 */
import { readdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, pipeline, RawImage } from '@xenova/transformers';
import * as jpeg from 'jpeg-js';

type Kind = 'unit' | 'floorplan' | 'amenity' | 'exterior';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const IMAGES = join(ROOT, 'public/images');
const OUT = join(ROOT, 'scripts/photo-classes.json');
const MANIFEST = join(ROOT, 'src/data/photos.json');
const LISTINGS = join(ROOT, 'src/data/listings.json');
const RECS = 'C:/Users/Isaac/AppData/Local/Temp/se-recs.json';
const FORCE = process.argv.includes('--force');

env.allowLocalModels = false;
env.useBrowserCache = false;

const LABELS = [
  'private apartment kitchen bedroom bathroom or living room interior',
  'black and white architectural floor plan blueprint drawing',
  'apartment building amenity lobby gym rooftop lounge courtyard pool',
  'exterior facade or entrance of an apartment building',
] as const;

const KIND_OF: Record<(typeof LABELS)[number], Kind> = {
  'private apartment kitchen bedroom bathroom or living room interior': 'unit',
  'black and white architectural floor plan blueprint drawing': 'floorplan',
  'apartment building amenity lobby gym rooftop lounge courtyard pool': 'amenity',
  'exterior facade or entrance of an apartment building': 'exterior',
};

function whiteRatio(abs: string): number {
  try {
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
  } catch {
    return 0;
  }
}

function hashFromSource(url: string): string | null {
  const m = url.match(/\/fp\/([0-9a-f]+)-/i);
  return m?.[1] ?? null;
}

function seFloorHashes(): Map<string, Set<number>> {
  /** listingId → set of 1-based photo indices that StreetEasy labeled floor plan */
  const out = new Map<string, Set<number>>();
  if (!existsSync(RECS) || !existsSync(MANIFEST) || !existsSync(LISTINGS)) return out;
  const recs = JSON.parse(readFileSync(RECS, 'utf8')) as Record<
    string,
    { ids?: string[]; labels?: string[] }
  >;
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8')) as Record<
    string,
    { sources?: string[] }
  >;
  const listings = JSON.parse(readFileSync(LISTINGS, 'utf8')) as {
    id: string;
    streetEasyUrl?: string;
  }[];

  for (const l of listings) {
    if (!l.streetEasyUrl) continue;
    let path: string;
    try {
      path = new URL(l.streetEasyUrl).pathname.replace(/\/$/, '');
    } catch {
      continue;
    }
    const rec = recs[path];
    if (!rec?.ids || !rec.labels) continue;
    const floorHashes = new Set<string>();
    rec.labels.forEach((lab, i) => {
      if (/floor\s*plan/i.test(lab) && rec.ids![i]) floorHashes.add(rec.ids![i]);
    });
    if (!floorHashes.size) continue;
    const sources = manifest[l.id]?.sources ?? [];
    const idxs = new Set<number>();
    sources.forEach((src, i) => {
      const h = hashFromSource(src);
      if (h && floorHashes.has(h)) idxs.add(i + 1);
    });
    // Also match against original download order files by hash in sources from photos.json
    // File numbers may no longer align after curation — classify by reading current files'
    // corresponding source from a full scan: use hash→file via uncured sources if present.
    if (idxs.size) out.set(l.id, idxs);
  }
  return out;
}

/** Map photo hash → kind floorplan from SE labels, keyed by listing + source hash */
function seFloorHashSet(): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  if (!existsSync(RECS) || !existsSync(LISTINGS)) return out;
  const recs = JSON.parse(readFileSync(RECS, 'utf8')) as Record<
    string,
    { ids?: string[]; labels?: string[] }
  >;
  const listings = JSON.parse(readFileSync(LISTINGS, 'utf8')) as {
    id: string;
    streetEasyUrl?: string;
    photoSources?: string[];
  }[];
  for (const l of listings) {
    if (!l.streetEasyUrl) continue;
    let path: string;
    try {
      path = new URL(l.streetEasyUrl).pathname.replace(/\/$/, '');
    } catch {
      continue;
    }
    const rec = recs[path];
    if (!rec?.ids || !rec.labels) continue;
    const set = new Set<string>();
    rec.labels.forEach((lab, i) => {
      if (/floor\s*plan/i.test(lab) && rec.ids![i]) set.add(rec.ids![i]);
    });
    if (set.size) out.set(l.id, set);
  }
  return out;
}

async function main() {
  console.log('Loading CLIP model…');
  const classifier = await pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32');
  const seFloors = seFloorHashSet();
  const manifest = existsSync(MANIFEST)
    ? (JSON.parse(readFileSync(MANIFEST, 'utf8')) as Record<string, { sources?: string[]; photos?: string[] }>)
    : {};

  // Build listingId → fileNum → sourceHash from whatever sources we still have
  const hashByFile = new Map<string, Map<string, string>>();
  for (const [id, entry] of Object.entries(manifest)) {
    const m = new Map<string, string>();
    (entry.photos ?? []).forEach((p, i) => {
      const num = p.match(/\/(\d+)\./)?.[1];
      const src = entry.sources?.[i];
      const h = src ? hashFromSource(src) : null;
      if (num && h) m.set(num, h);
    });
    // Also try photoSources order = original download order (file 1..n)
    const listing = (
      JSON.parse(readFileSync(LISTINGS, 'utf8')) as { id: string; photoSources?: string[] }[]
    ).find((x) => x.id === id);
    listing?.photoSources?.forEach((src, i) => {
      const h = hashFromSource(src);
      if (h) m.set(String(i + 1), h);
    });
    hashByFile.set(id, m);
  }

  const dirs = readdirSync(IMAGES, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const result: Record<string, Record<string, Kind>> = !FORCE && existsSync(OUT)
    ? JSON.parse(readFileSync(OUT, 'utf8'))
    : {};

  const counts = { unit: 0, floorplan: 0, amenity: 0, exterior: 0 };

  for (const id of dirs) {
    const files = readdirSync(join(IMAGES, id))
      .filter((f) => /^\d+\.(jpg|jpeg|png|webp)$/i.test(f))
      .sort((a, b) => parseInt(a) - parseInt(b));

    if (!result[id]) result[id] = {};
    console.log(`\n${id} (${files.length} photos)`);

    for (const file of files) {
      const num = file.replace(/\.(jpg|jpeg|png|webp)$/i, '');
      if (!FORCE && result[id][num] && result[id][num] !== 'amenity') {
        // still re-check weak prior amenity? skip cached non-amenity when not forcing
      }
      if (!FORCE && result[id][num]) {
        counts[result[id][num]]++;
        continue;
      }

      const abs = join(IMAGES, id, file);
      const seHash = hashByFile.get(id)?.get(num);
      if (seHash && seFloors.get(id)?.has(seHash)) {
        result[id][num] = 'floorplan';
        counts.floorplan++;
        process.stdout.write(`  ${num}=floorplan(se)`);
        continue;
      }

      try {
        const image = await RawImage.read(abs);
        const out = (await classifier(image, [...LABELS], {
          hypothesis_template: 'a photo of {}',
        })) as { label: string; score: number }[];

        let top = out[0]?.label as (typeof LABELS)[number];
        let kind = KIND_OF[top] ?? 'amenity';
        let score = out[0]?.score ?? 0;

        // Floor plans must look like line drawings (mostly white)
        if (kind === 'floorplan') {
          const wr = whiteRatio(abs);
          if (wr < 0.45 || score < 0.55) {
            const alt = out.find((o) => KIND_OF[o.label as (typeof LABELS)[number]] !== 'floorplan');
            if (alt) {
              top = alt.label as (typeof LABELS)[number];
              kind = KIND_OF[top];
              score = alt.score;
            } else {
              kind = 'unit';
            }
          }
        }

        // Promote high-confidence white drawings even if CLIP said unit
        if (kind !== 'floorplan' && whiteRatio(abs) > 0.7) {
          const fp = out.find((o) => /floor plan/i.test(o.label));
          if (fp && fp.score > 0.25) {
            kind = 'floorplan';
            score = fp.score;
          }
        }

        result[id][num] = kind;
        counts[kind]++;
        process.stdout.write(`  ${num}=${kind}(${score.toFixed(2)})`);
      } catch (e) {
        console.warn(`\n  fail ${file}:`, (e as Error).message);
        result[id][num] = 'amenity';
        counts.amenity++;
      }
    }
    writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n');
    console.log('');
  }

  // Second pass: fix cached bad floorplans with white heuristic
  for (const [id, map] of Object.entries(result)) {
    for (const [num, kind] of Object.entries(map)) {
      if (kind !== 'floorplan') continue;
      const abs = join(IMAGES, id, `${num}.jpg`);
      if (!existsSync(abs)) continue;
      const seHash = hashByFile.get(id)?.get(num);
      if (seHash && seFloors.get(id)?.has(seHash)) continue;
      if (whiteRatio(abs) < 0.45) {
        map[num] = 'unit';
        counts.floorplan--;
        counts.unit++;
      }
    }
  }
  writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n');

  const noUnit: string[] = [];
  const noFp: string[] = [];
  for (const [id, map] of Object.entries(result)) {
    const vals = Object.values(map);
    if (!vals.includes('unit')) noUnit.push(id);
    if (!vals.includes('floorplan')) noFp.push(id);
  }

  console.log('\nCounts:', counts);
  console.log(`Listings: ${Object.keys(result).length}`);
  console.log(`No unit interiors (${noUnit.length}): ${noUnit.join(', ') || '—'}`);
  console.log(`No floor plan (${noFp.length}): ${noFp.join(', ') || '—'}`);
  console.log(`Wrote ${OUT}`);
  void seFloorHashes;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
