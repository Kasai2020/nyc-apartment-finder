import type { BaseMap, Neighborhood, Office } from './types';

export const OFFICES: Office[] = [
  {
    id: 'me',
    label: 'My office',
    address: '25 Flatbush Ave, Brooklyn',
    lat: 40.6869,
    lng: -73.9809,
    daysPerWeek: 5,
    lines: ['2', '3', '4', '5', 'B', 'Q', 'R', 'G'],
  },
  {
    id: 'gf',
    label: "GF's office",
    address: 'Grand Central Terminal',
    lat: 40.7534,
    lng: -73.9768,
    daysPerWeek: 3,
    lines: ['4', '5', '6', '7', 'S'],
  },
];

export const OFFICE_ME = OFFICES[0];
export const OFFICE_GF = OFFICES[1];

/** Combined score weights: a straight 50/50 average of the two commutes. */
export const WEIGHT_ME = 1;
export const WEIGHT_GF = 1;

export const NEIGHBORHOODS: Neighborhood[] = [
  'Greenpoint',
  'Williamsburg',
  'Fort Greene',
  'Downtown Brooklyn',
  'Cobble Hill',
  'Carroll Gardens',
  'Upper East Side',
  'FiDi',
];

// CARTO's basemaps now require an API key, so Light/Dark use Esri's keyless
// canvas tiles. Their label layers are drawn above the heatmap.
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas';
const ESRI_ATTR = 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors';

export const BASEMAPS: Record<
  BaseMap,
  { label: string; url: string; labels?: string; attribution: string; dark?: boolean }
> = {
  light: {
    label: 'Light',
    url: `${ESRI}/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    attribution: ESRI_ATTR,
  },
  dark: {
    label: 'Dark',
    url: `${ESRI}/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    attribution: ESRI_ATTR,
    dark: true,
  },
  osm: {
    label: 'OSM',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
};

export const MAP_CENTER: [number, number] = [40.7128, -73.985];
export const MAP_ZOOM = 12;

/** Average walking speed in meters/minute (~3 mph). */
export const WALK_M_PER_MIN = 80;

/** Heatmap color stops: minutes -> color (emerald to red). */
export const HEAT_STOPS: { min: number; color: [number, number, number] }[] = [
  { min: 18, color: [16, 185, 129] }, // emerald
  { min: 28, color: [132, 204, 22] }, // lime
  { min: 38, color: [250, 204, 21] }, // amber
  { min: 50, color: [249, 115, 22] }, // orange
  { min: 70, color: [239, 68, 68] }, // red
];

export const AREA_COLORS: Record<Neighborhood, string> = {
  Greenpoint: '#0ea5e9',
  Williamsburg: '#6366f1',
  'Fort Greene': '#8b5cf6',
  'Downtown Brooklyn': '#ec4899',
  'Cobble Hill': '#f43f5e',
  'Carroll Gardens': '#f97316',
  'Upper East Side': '#14b8a6',
  FiDi: '#64748b',
};
