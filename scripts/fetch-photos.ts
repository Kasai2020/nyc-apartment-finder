/**
 * Downloads every listing's photoSources into public/images/<listing-id>/ and
 * writes src/data/photos.json (the manifest the app reads).
 *
 *   npm run photos            # download anything missing
 *   npm run photos -- --force # re-download everything
 *
 * Each image must return HTTP 200, an image/* content-type, and valid
 * JPEG/PNG/WebP magic bytes. Listings that end up with zero working photos are
 * recorded with an empty list, and the app hides them.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

type Listing = { id: string; name: string; photoSources?: string[] };
type ManifestEntry = { photos: string[]; sources: string[]; checkedAt: string };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LISTINGS = join(ROOT, 'src/data/listings.json');
const MANIFEST = join(ROOT, 'src/data/photos.json');
const IMAGES = join(ROOT, 'public/images');
const FORCE = process.argv.includes('--force');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

/** Zillow's photo CDN serves several renditions of the same photo; prefer JPG. */
function candidates(url: string): string[] {
  const m = url.match(/^(https:\/\/photos\.zillowstatic\.com\/fp\/[0-9a-f]+)-[^/]+$/i);
  if (!m) return [url];
  const base = m[1];
  return [
    `${base}-cc_ft_1536.jpg`,
    `${base}-uncropped_scaled_within_1536_1152.jpg`,
    `${base}-full.jpg`,
    url,
  ];
}

function sniff(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 4).toString('hex') === '89504e47') return 'png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

async function download(url: string): Promise<{ buf: Buffer; ext: string; from: string } | null> {
  for (const candidate of candidates(url)) {
    try {
      const res = await fetch(candidate, {
        headers: { 'User-Agent': UA, Accept: 'image/jpeg,image/webp,image/*;q=0.8', Referer: 'https://streeteasy.com/' },
        redirect: 'follow',
      });
      const type = res.headers.get('content-type') ?? '';
      if (res.status !== 200 || !type.startsWith('image/')) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      const ext = sniff(buf);
      if (!ext || buf.length < 5_000) continue;
      return { buf, ext, from: candidate };
    } catch {
      /* try next rendition */
    }
  }
  return null;
}

function existingFiles(id: string): string[] {
  const dir = join(IMAGES, id);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /^\d+\.(jpg|png|webp)$/.test(f))
    .sort((a, b) => parseInt(a) - parseInt(b));
}

async function main() {
  const listings: Listing[] = JSON.parse(readFileSync(LISTINGS, 'utf8'));
  const manifest: Record<string, ManifestEntry> = existsSync(MANIFEST)
    ? JSON.parse(readFileSync(MANIFEST, 'utf8'))
    : {};

  let ok = 0;
  const dropped: string[] = [];

  for (const l of listings) {
    const sources = l.photoSources ?? [];
    const dir = join(IMAGES, l.id);
    const prev = manifest[l.id];
    const unchanged = prev && JSON.stringify(prev.sources) === JSON.stringify(sources);

    if (!FORCE && unchanged && prev.photos.length > 0 && existingFiles(l.id).length === prev.photos.length) {
      console.log(`✓ ${l.id}: ${prev.photos.length} photo(s) already downloaded`);
      ok++;
      continue;
    }

    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });

    const photos: string[] = [];
    for (const src of sources) {
      const got = await download(src);
      if (!got) {
        console.warn(`  ✗ ${l.id}: failed ${src}`);
        continue;
      }
      const file = `${photos.length + 1}.${got.ext}`;
      writeFileSync(join(dir, file), got.buf);
      photos.push(`images/${l.id}/${file}`);
      console.log(`  ↓ ${l.id}/${file}  ${(got.buf.length / 1024).toFixed(0)} KB  (${got.from.split('/').pop()})`);
    }

    manifest[l.id] = { photos, sources, checkedAt: new Date().toISOString() };
    if (photos.length) {
      ok++;
      console.log(`✓ ${l.id}: ${photos.length} photo(s)`);
    } else {
      dropped.push(l.id);
      rmSync(dir, { recursive: true, force: true });
      console.warn(`✗ ${l.id}: no working photos, will be hidden in the app`);
    }
  }

  // Forget listings that were removed from listings.json.
  for (const id of Object.keys(manifest)) {
    if (!listings.some((l) => l.id === id)) delete manifest[id];
  }

  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`\n${ok}/${listings.length} listings have local photos. Manifest: src/data/photos.json`);
  if (dropped.length) console.log(`Hidden (no working photos): ${dropped.join(', ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
