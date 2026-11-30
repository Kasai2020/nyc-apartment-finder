import LZString from 'lz-string';
import { NEIGHBORHOODS } from '../config';
import type { AppState } from '../types';

const STORAGE_KEY = 'nyc-1br-finder:v1';
const HASH_KEY = 'state=';

export const DEFAULT_STATE: AppState = {
  maxBudget: 5200,
  maxCommute: 60,
  areas: [...NEIGHBORHOODS],
  shortlistOnly: false,
  shortlist: [],
  notes: {},
  heatOn: true,
  heatMode: 'combined',
  heatOpacity: 0.55,
  baseMap: 'light',
  showG: true,
  lineToggles: { '456': false, Q: false, '7': false, '23': false, F: false, L: false },
  custom: [],
};

/** Merge an untrusted partial state over the defaults, dropping junk. */
function sanitize(raw: unknown): AppState {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATE;
  const r = raw as Partial<AppState>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : d);
  return {
    maxBudget: num(r.maxBudget, DEFAULT_STATE.maxBudget),
    maxCommute: num(r.maxCommute, DEFAULT_STATE.maxCommute),
    areas: Array.isArray(r.areas)
      ? r.areas.filter((a) => NEIGHBORHOODS.includes(a))
      : DEFAULT_STATE.areas,
    shortlistOnly: !!r.shortlistOnly,
    shortlist: Array.isArray(r.shortlist) ? r.shortlist.filter((x) => typeof x === 'string') : [],
    notes: r.notes && typeof r.notes === 'object' ? (r.notes as Record<string, string>) : {},
    heatOn: r.heatOn ?? DEFAULT_STATE.heatOn,
    heatMode: r.heatMode === 'me' || r.heatMode === 'gf' ? r.heatMode : 'combined',
    heatOpacity: num(r.heatOpacity, DEFAULT_STATE.heatOpacity),
    baseMap: r.baseMap === 'dark' || r.baseMap === 'osm' ? r.baseMap : 'light',
    showG: r.showG ?? DEFAULT_STATE.showG,
    lineToggles: { ...DEFAULT_STATE.lineToggles, ...(r.lineToggles ?? {}) },
    custom: Array.isArray(r.custom) ? r.custom : [],
  };
}

export function encodeState(s: AppState): string {
  return LZString.compressToEncodedURIComponent(JSON.stringify(s));
}

export function decodeState(encoded: string): AppState | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    return sanitize(JSON.parse(json));
  } catch {
    return null;
  }
}

/** URL hash wins (so a shared link opens exactly what was sent), then localStorage. */
export function loadState(): AppState {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith(HASH_KEY)) {
    const fromHash = decodeState(hash.slice(HASH_KEY.length));
    if (fromHash) return fromHash;
  }
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return sanitize(JSON.parse(stored));
  } catch {
    /* private mode / corrupted storage */
  }
  return DEFAULT_STATE;
}

export function saveState(s: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* ignore quota errors */
  }
  const next = `#${HASH_KEY}${encodeState(s)}`;
  if (window.location.hash !== next) {
    history.replaceState(null, '', next);
  }
}

export function shareUrl(s: AppState): string {
  const { origin, pathname, search } = window.location;
  return `${origin}${pathname}${search}#${HASH_KEY}${encodeState(s)}`;
}
