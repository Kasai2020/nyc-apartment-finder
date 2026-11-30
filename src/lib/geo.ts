import { WALK_M_PER_MIN } from '../config';

export type LatLng = { lat: number; lng: number };

const R = 6371000; // earth radius meters
const toRad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in meters. */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const la1 = toRad(a.lat);
  const la2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * NYC streets run on a grid rotated ~29deg from true north. We approximate real
 * on-foot distance by inflating the straight-line distance by a grid factor,
 * which is a good stand-in for Manhattan-grid blocks without routing.
 */
const GRID_FACTOR = 1.28;

export function walkMeters(a: LatLng, b: LatLng): number {
  return haversine(a, b) * GRID_FACTOR;
}

/**
 * Walking minutes between two points. Returns Infinity when the straight path
 * crosses a river (you can't walk across the East River / Hudson), which forces
 * the router to use the subway instead.
 */
export function walkMinutes(a: LatLng, b: LatLng): number {
  if (crossesWater(a, b)) return Infinity;
  return walkMeters(a, b) / WALK_M_PER_MIN;
}

/**
 * Rough river centerlines (Greenpoint -> Lower Manhattan). Any walking segment
 * that intersects one of these polylines is treated as blocked by water.
 */
const EAST_RIVER: LatLng[] = [
  { lat: 40.7905, lng: -73.9365 },
  { lat: 40.772, lng: -73.945 },
  { lat: 40.758, lng: -73.9565 },
  { lat: 40.7455, lng: -73.966 },
  { lat: 40.736, lng: -73.968 },
  { lat: 40.7275, lng: -73.966 },
  { lat: 40.717, lng: -73.97 },
  { lat: 40.708, lng: -73.975 },
  { lat: 40.7055, lng: -73.985 },
  { lat: 40.7045, lng: -73.995 },
  { lat: 40.703, lng: -73.999 },
  { lat: 40.698, lng: -74.006 },
  { lat: 40.692, lng: -74.012 },
  { lat: 40.6875, lng: -74.019 },
];

const HUDSON_RIVER: LatLng[] = [
  { lat: 40.79, lng: -73.9735 },
  { lat: 40.775, lng: -73.996 },
  { lat: 40.76, lng: -74.0075 },
  { lat: 40.745, lng: -74.012 },
  { lat: 40.73, lng: -74.0145 },
  { lat: 40.715, lng: -74.017 },
  { lat: 40.705, lng: -74.019 },
];

const RIVERS = [EAST_RIVER, HUDSON_RIVER];

export function crossesWater(a: LatLng, b: LatLng): boolean {
  for (const river of RIVERS) {
    for (let i = 0; i < river.length - 1; i++) {
      if (segmentsIntersect(a, b, river[i], river[i + 1])) return true;
    }
  }
  return false;
}

function orient(p: LatLng, q: LatLng, r: LatLng): number {
  const v = (q.lng - p.lng) * (r.lat - p.lat) - (q.lat - p.lat) * (r.lng - p.lng);
  if (Math.abs(v) < 1e-12) return 0;
  return v > 0 ? 1 : 2;
}

function onSeg(p: LatLng, q: LatLng, r: LatLng): boolean {
  return (
    Math.min(p.lng, r.lng) <= q.lng &&
    q.lng <= Math.max(p.lng, r.lng) &&
    Math.min(p.lat, r.lat) <= q.lat &&
    q.lat <= Math.max(p.lat, r.lat)
  );
}

function segmentsIntersect(p1: LatLng, p2: LatLng, p3: LatLng, p4: LatLng): boolean {
  const o1 = orient(p1, p2, p3);
  const o2 = orient(p1, p2, p4);
  const o3 = orient(p3, p4, p1);
  const o4 = orient(p3, p4, p2);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSeg(p1, p3, p2)) return true;
  if (o2 === 0 && onSeg(p1, p4, p2)) return true;
  if (o3 === 0 && onSeg(p3, p1, p4)) return true;
  if (o4 === 0 && onSeg(p3, p2, p4)) return true;
  return false;
}
