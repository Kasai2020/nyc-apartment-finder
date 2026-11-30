import { OFFICE_GF, OFFICE_ME, WALK_M_PER_MIN, WEIGHT_GF, WEIGHT_ME } from '../config';
import type { Commute, Office, Route, Station } from '../types';
import { walkMeters, walkMinutes, type LatLng } from './geo';
import stationData from '../data/stations.json';

export const STATIONS = stationData as Station[];

/** Walking-only time to an office door (Infinity if blocked by water). */
function directWalk(point: LatLng, office: Office): number {
  return walkMinutes(point, { lat: office.lat, lng: office.lng });
}

/**
 * Best walking + subway route from an arbitrary point to one office.
 * Considers walking to each nearby station, riding, then the baked-in egress
 * walk at the destination; also considers simply walking the whole way.
 */
export function computeRoute(
  point: LatLng,
  office: Office,
  stations: Station[] = STATIONS,
): Route {
  const leg = office.id === 'me' ? ('me' as const) : ('gf' as const);

  let best: Route | null = null;

  // Option A: pure walk (only sensible for short, water-free trips)
  const walkOnly = directWalk(point, office);
  if (walkOnly !== Infinity && walkOnly <= 35) {
    best = {
      minutes: round(walkOnly),
      walkMin: round(walkOnly),
      transitMin: 0,
      station: null,
      lines: [],
      transfers: 0,
      mode: 'walk',
      label: `Walk ${round(walkOnly)} min`,
    };
  }

  // Option B: walk to a nearby station, then ride.
  for (const st of stations) {
    // cheap reject before haversine + water test (22 min walk ~ 1.4 km straight-line)
    if (Math.abs(st.lat - point.lat) > 0.014 || Math.abs(st.lng - point.lng) > 0.019) continue;
    const w = walkMinutes(point, st);
    if (w === Infinity || w > 22) continue; // too far to walk / across water
    const transit = st[leg].min;
    const total = w + transit;
    if (!best || total < best.minutes) {
      best = {
        minutes: round(total),
        walkMin: round(w),
        transitMin: round(transit),
        station: st,
        lines: st[leg].board === 'Walk' ? [] : [st[leg].board],
        transfers: st[leg].transfers,
        mode: 'walk+subway',
        label: legLabel(w, st, leg, office, total),
      };
    }
  }

  // Fallback: nothing within walking range (rare). Snap to closest station.
  if (!best) {
    let closest = stations[0];
    let cd = Infinity;
    for (const st of stations) {
      const d = walkMeters(point, st);
      if (d < cd) {
        cd = d;
        closest = st;
      }
    }
    const w = cd / WALK_M_PER_MIN;
    const transit = closest[leg].min;
    best = {
      minutes: round(w + transit),
      walkMin: round(w),
      transitMin: round(transit),
      station: closest,
      lines: [closest[leg].board],
      transfers: closest[leg].transfers,
      mode: 'walk+subway',
      label: legLabel(w, closest, leg, office, w + transit),
    };
  }

  return best;
}

export function computeCommute(point: LatLng, stations: Station[] = STATIONS): Commute {
  const me = computeRoute(point, OFFICE_ME, stations);
  const gf = computeRoute(point, OFFICE_GF, stations);
  const combinedMin = (WEIGHT_ME * me.minutes + WEIGHT_GF * gf.minutes) / (WEIGHT_ME + WEIGHT_GF);
  // weekly round-trip hours for both commuters combined, based on actual office days
  const weeklyHours =
    (me.minutes * 2 * OFFICE_ME.daysPerWeek + gf.minutes * 2 * OFFICE_GF.daysPerWeek) / 60;
  return {
    me,
    gf,
    combinedMin: round(combinedMin),
    weeklyHours: Math.round(weeklyHours * 10) / 10,
  };
}

/** The single number a heat cell / card is colored by, given a mode. */
export function scoreForMode(c: Commute, mode: 'combined' | 'me' | 'gf'): number {
  if (mode === 'me') return c.me.minutes;
  if (mode === 'gf') return c.gf.minutes;
  return c.combinedMin;
}

function legLabel(
  walk: number,
  st: Station,
  leg: 'me' | 'gf',
  office: Office,
  total: number,
): string {
  const l = st[leg];
  if (l.board === 'Walk') {
    return `Walk ${round(walk)}m past ${st.name} → ${office.label} · ~${round(total)}m`;
  }
  const xfer = l.transfers > 0 ? ` (+${l.transfers} transfer)` : '';
  return `Walk ${round(walk)}m → ${st.name} · ${l.board}${xfer} → ${office.label} · ~${round(total)}m`;
}

function round(n: number): number {
  return Math.round(n);
}

/** True when the point has a station (or an office) within reasonable walking range. */
export function isReachable(r: Route): boolean {
  return r.mode === 'walk' || r.walkMin <= 22;
}
