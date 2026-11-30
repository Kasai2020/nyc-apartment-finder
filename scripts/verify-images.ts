/**
 * Runs before `npm run build`. Fails the build if any photo referenced in the
 * manifest (src/data/photos.json) is missing or isn't a real JPEG/PNG/WebP.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest: Record<string, { photos: string[] }> = JSON.parse(
  readFileSync(join(ROOT, 'src/data/photos.json'), 'utf8'),
);
const listings: { id: string }[] = JSON.parse(readFileSync(join(ROOT, 'src/data/listings.json'), 'utf8'));

function isImage(buf: Buffer): boolean {
  if (buf.length < 5_000) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  if (buf.subarray(0, 4).toString('hex') === '89504e47') return true;
  return buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
}

const errors: string[] = [];
let count = 0;
for (const [id, entry] of Object.entries(manifest)) {
  for (const p of entry.photos) {
    const file = join(ROOT, 'public', p);
    if (!existsSync(file)) errors.push(`${id}: missing ${p}`);
    else if (!isImage(readFileSync(file))) errors.push(`${id}: not a valid image ${p}`);
    else count++;
  }
}

const missing = listings.filter((l) => !manifest[l.id]).map((l) => l.id);
if (missing.length) {
  console.warn(
    `⚠ ${missing.length} listing(s) have no local photos yet (${missing.join(', ')}).\n` +
      `  Run \`npm run photos\` to download them into public/images/.`,
  );
}

if (errors.length) {
  console.error(`✗ Broken images:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ ${count} local listing photos verified`);
