/**
 * Reorder/filter listing galleries using scripts/photo-classes.json
 * (unit / floorplan / amenity / exterior). Prefer unit interiors + floor plans;
 * drop amenity/exterior when enough unit content exists.
 *
 *   npx tsx scripts/curate-photos.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const IMAGES_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../public/images');

type Listing = {
  id: string;
  highlights?: string[];
  photoSources?: string[];
};
type Kind = 'unit' | 'floorplan' | 'amenity' | 'exterior' | 'unknown';
type ManifestEntry = {
  photos: string[];
  sources: string[];
  /** Parallel to photos: unit | floorplan | amenity | exterior | unknown */
  kinds?: Kind[];
  checkedAt: string;
};

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LISTINGS = join(ROOT, 'src/data/listings.json');
const MANIFEST = join(ROOT, 'src/data/photos.json');
const CLASSES = join(ROOT, 'scripts/photo-classes.json');

const MIN_UNIT = 3;

function numFromPhotoPath(p: string): string {
  const m = p.match(/\/(\d+)\.(jpg|jpeg|png|webp)$/i);
  return m?.[1] ?? '';
}

function main() {
  if (!existsSync(CLASSES)) {
    console.error(`Missing ${CLASSES}. Run the photo classifier first.`);
    process.exit(1);
  }

  const classes = JSON.parse(readFileSync(CLASSES, 'utf8')) as Record<string, Record<string, Kind>>;
  const listings: Listing[] = JSON.parse(readFileSync(LISTINGS, 'utf8'));
  const manifest: Record<string, ManifestEntry> = JSON.parse(readFileSync(MANIFEST, 'utf8'));

  const summary: {
    id: string;
    before: number;
    after: number;
    unit: number;
    fp: number;
    dropped: number;
  }[] = [];

  for (const l of listings) {
    const entry = manifest[l.id];
    if (!entry?.photos?.length) continue;
    const map = classes[l.id] ?? {};

    // Classify every on-disk photo (not just the previous curated subset)
    const diskPhotos = Object.keys(map)
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => a - b)
      .map((n) => `images/${l.id}/${n}.jpg`)
      .filter((p) => existsSync(join(IMAGES_DIR, p.replace(/^images\//, ''))));
    const fullSources = l.photoSources ?? entry.sources ?? [];

    type Item = { photo: string; source?: string; kind: Kind; n: number };
    const pool = diskPhotos.length ? diskPhotos : entry.photos.filter((p) => existsSync(join(IMAGES_DIR, p.replace(/^images\//, ''))));
    const items: Item[] = pool.map((photo, idx) => {
      const n = numFromPhotoPath(photo);
      const kind = (map[n] as Kind | undefined) ?? 'unknown';
      const ni = Number(n) || idx + 1;
      const source = fullSources[ni - 1] ?? entry.sources[idx];
      return { photo, source, kind, n: ni };
    });

    const units = items.filter((i) => i.kind === 'unit');
    const floorplans = items.filter((i) => i.kind === 'floorplan');
    const other = items.filter((i) => i.kind !== 'unit' && i.kind !== 'floorplan');

    const kept: Item[] = [];
    // Card/hero: unit shots first
    kept.push(...units);
    // Floor plan near the front (after 1–2 unit shots)
    if (floorplans.length) {
      kept.splice(Math.min(2, kept.length), 0, ...floorplans);
    }
    // Only keep amenity/exterior if we lack unit coverage
    if (units.length < MIN_UNIT) {
      kept.push(...other.slice(0, Math.max(0, MIN_UNIT - units.length + 1)));
    }

    const seen = new Set<string>();
    const finalItems = kept.filter((i) => {
      if (seen.has(i.photo)) return false;
      seen.add(i.photo);
      return true;
    });

    const before = entry.photos.length;
    entry.photos = finalItems.map((i) => i.photo);
    entry.sources = finalItems.map((i) => i.source).filter(Boolean) as string[];
    entry.kinds = finalItems.map((i) => i.kind);
    entry.checkedAt = new Date().toISOString();
    // Keep full photoSources (download order) intact — only the manifest is curated.
    if (floorplans.length) {
      const hl = l.highlights ?? [];
      if (!hl.some((h) => /floor plan/i.test(h))) {
        l.highlights = ['Floor plan included', ...hl].slice(0, 6);
      }
    }

    summary.push({
      id: l.id,
      before,
      after: finalItems.length,
      unit: units.length,
      fp: floorplans.length,
      dropped: before - finalItems.length,
    });
  }

  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(LISTINGS, JSON.stringify(listings, null, 2) + '\n');

  console.log('\nCurated (before→after | unit photos | floorplans | dropped):');
  for (const s of summary) {
    console.log(
      `${s.id.padEnd(36)} ${String(s.before).padStart(2)}→${String(s.after).padStart(2)}  unit ${String(s.unit).padStart(2)}  fp ${s.fp}  −${s.dropped}`,
    );
  }
  const noUnit = summary.filter((s) => s.unit === 0).map((s) => s.id);
  const noFp = summary.filter((s) => s.fp === 0).map((s) => s.id);
  console.log(`\nDropped ${summary.reduce((a, s) => a + s.dropped, 0)} amenity/exterior shots.`);
  console.log(`Floor plans: ${summary.filter((s) => s.fp > 0).length}/${summary.length}`);
  if (noUnit.length) console.log(`No unit interiors: ${noUnit.join(', ')}`);
  if (noFp.length) console.log(`No floor plan: ${noFp.length} listings`);
}

main();
