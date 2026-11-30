/**
 * Replace building-page listings with a specific available 1BR unit extract.
 * Usage: node scripts/merge-unit-replace.mjs <listingId> <path-to-rec.json>
 */
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LISTINGS = join(ROOT, 'src/data/listings.json');
const MANIFEST = join(ROOT, 'src/data/photos.json');
const IMAGES = join(ROOT, 'public/images');
const CLASSES = join(ROOT, 'scripts/photo-classes.json');

const listingId = process.argv[2];
const recPath = process.argv[3];
if (!listingId || !recPath) {
  console.error('Usage: node scripts/merge-unit-replace.mjs <listingId> <rec.json>');
  process.exit(1);
}

const r = JSON.parse(readFileSync(recPath, 'utf8'));
const listings = JSON.parse(readFileSync(LISTINGS, 'utf8'));
const i = listings.findIndex((l) => l.id === listingId);
if (i < 0) {
  console.error('listing not found', listingId);
  process.exit(1);
}

const prev = listings[i];
const price = r.price || r.netEff;
const unit = (new URL(r.url).pathname.split('/').pop() || '').toUpperCase();
const street = (r.street || '').replace(/\s*#\S+$/, '').trim() || r.bname;
const name = r.bname || prev.name;

listings[i] = {
  ...prev,
  name,
  address: `${street}${r.zip ? `, ${/manhattan|new york|yorkville|financial|upper east|ues/i.test((r.locality || '') + ' ' + (r.title || '') + ' ' + r.url) ? 'New York' : 'Brooklyn'}, NY ${r.zip}` : prev.address.includes(',') ? prev.address.slice(prev.address.indexOf(',')) : ''}`,
  lat: r.lat ?? prev.lat,
  lng: r.lng ?? prev.lng,
  priceMin: r.netEff && r.netEff < price ? r.netEff : price,
  priceMax: price,
  beds: 1,
  baths: 1,
  streetEasyUrl: r.url.split('?')[0],
  status: 'available',
  asOf: '2026-11-29',
  note: `Specific available 1BR ${unit ? '#' + unit : ''}. Unit photos + floor plan from StreetEasy unit page.`,
  highlights: [
    ...(r.labels || []).some((l) => /floor plan/i.test(l)) ? ['Floor plan included'] : [],
    'Unit listing (not building gallery)',
    ...(prev.highlights || []).filter((h) => !/floor plan|near mccarren/i.test(h)),
  ].slice(0, 6),
  photoSources: (r.ids || []).map((hid) => `https://photos.zillowstatic.com/fp/${hid}-full.webp`),
  photos: [],
};

writeFileSync(LISTINGS, JSON.stringify(listings, null, 2) + '\n');

// Clear old photos so fetch redownloads for this unit
const dir = join(IMAGES, listingId);
if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
if (existsSync(MANIFEST)) {
  const m = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  delete m[listingId];
  writeFileSync(MANIFEST, JSON.stringify(m, null, 2) + '\n');
}
if (existsSync(CLASSES)) {
  const c = JSON.parse(readFileSync(CLASSES, 'utf8'));
  delete c[listingId];
  writeFileSync(CLASSES, JSON.stringify(c, null, 2) + '\n');
}

console.log('Replaced', listingId, '→', r.url, `$${price}`, `${r.ids.length} photos`);
