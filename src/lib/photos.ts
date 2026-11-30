import manifestData from '../data/photos.json';
import type { Listing } from '../types';

export type PhotoKind = 'unit' | 'floorplan' | 'amenity' | 'exterior' | 'unknown';

type ManifestEntry = {
  photos: string[];
  sources: string[];
  kinds?: PhotoKind[];
  checkedAt: string;
};
const manifest = manifestData as unknown as Record<string, ManifestEntry>;

const BASE = import.meta.env.BASE_URL;

function toUrl(p: string): string {
  return /^(https?:|data:|blob:)/.test(p) ? p : `${BASE}${p.replace(/^\//, '')}`;
}

export type ListingMedia = {
  /** All curated photos (unit first, floor plan early). */
  all: string[];
  /** Apartment interiors only. */
  unit: string[];
  /** Floor plan drawings. */
  floorPlans: string[];
};

/**
 * Photo URLs for a listing, in priority order:
 * 1. photos set directly on the listing (custom listings / hand-placed files)
 * 2. local files downloaded by `npm run photos` (from the manifest)
 * 3. the original source URLs, only until the download script has been run
 */
export function listingPhotos(l: Listing): string[] {
  return listingMedia(l).all;
}

export function listingMedia(l: Listing): ListingMedia {
  if (l.photos.length) {
    const all = l.photos.map(toUrl);
    return { all, unit: all, floorPlans: [] };
  }
  const m = manifest[l.id];
  if (m?.photos?.length) {
    const all = m.photos.map(toUrl);
    const kinds = m.kinds ?? [];
    const unit: string[] = [];
    const floorPlans: string[] = [];
    m.photos.forEach((p, i) => {
      const url = toUrl(p);
      const k = kinds[i] ?? 'unknown';
      if (k === 'floorplan') floorPlans.push(url);
      else if (k === 'unit' || k === 'unknown') unit.push(url);
      else unit.push(url); // leftover amenity kept only when unit coverage was thin
    });
    // If kinds missing, treat everything as unit gallery
    if (!kinds.length) return { all, unit: all, floorPlans: [] };
    return {
      all,
      unit: unit.length ? unit : all.filter((u) => !floorPlans.includes(u)),
      floorPlans,
    };
  }
  const fallback = (l.photoSources ?? []).map(toUrl);
  return { all: fallback, unit: fallback, floorPlans: [] };
}

/** Listings whose photos failed download/verification are hidden. */
export function hasWorkingPhotos(l: Listing): boolean {
  return listingMedia(l).all.length > 0;
}

export function photosAreLocal(l: Listing): boolean {
  return !l.photos.length && !!manifest[l.id]?.photos.length;
}

/** Unit label from StreetEasy path, e.g. /building/foo/e503 → #E503 */
export function unitLabel(l: Listing): string | null {
  try {
    const parts = new URL(l.streetEasyUrl).pathname.split('/').filter(Boolean);
    if (parts[0] !== 'building' || parts.length < 3) return null;
    const raw = parts[2];
    if (!raw || raw.length > 12) return null;
    return `#${raw.toUpperCase()}`;
  } catch {
    return null;
  }
}
