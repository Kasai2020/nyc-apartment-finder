export type Office = {
  id: 'me' | 'gf';
  label: string;
  address: string;
  lat: number;
  lng: number;
  /** How many round-trips per week (used for the weighted combined score). */
  daysPerWeek: number;
  lines: string[];
};

/** One subway station with precomputed subway+egress time to each office. */
export type Station = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  lines: string[];
  /** Commute to my office (25 Flatbush): subway ride + transfers + walk from the arrival station. */
  me: StationLeg;
  /** Commute to GF office (Grand Central). */
  gf: StationLeg;
};

export type StationLeg = {
  /** minutes of subway (incl. wait + transfer) + walk from arrival station to the office door */
  min: number;
  /** the line you board at this station toward the office */
  board: string;
  /** number of transfers along the way */
  transfers: number;
};

/** A fully-resolved commute from an arbitrary point to one office. */
export type Route = {
  minutes: number;
  walkMin: number;
  transitMin: number;
  /** null when the best option is to just walk */
  station: Station | null;
  lines: string[];
  transfers: number;
  mode: 'walk' | 'walk+subway';
  label: string;
};

export type Commute = {
  me: Route;
  gf: Route;
  combinedMin: number;
  /** weekly round-trip hours across both of us */
  weeklyHours: number;
};

export type Listing = {
  id: string;
  name: string;
  address: string;
  neighborhood: Neighborhood;
  lat: number;
  lng: number;
  priceMin: number;
  priceMax: number;
  beds: 1;
  baths: 1;
  streetEasyUrl: string;
  highlights: string[];
  /** Local paths (images/<id>/1.jpg) or, for custom listings, photo URLs. */
  photos: string[];
  /** Original photo URLs that `npm run photos` downloads into public/images/<id>/. */
  photoSources?: string[];
  status?: 'available' | 'watch';
  /** Date the price/availability was last checked on StreetEasy (YYYY-MM-DD). */
  asOf?: string;
  note?: string;
  /** Optional precomputed commute snapshot (the app also recomputes live). */
  commute?: {
    me: { minutes: number; label: string };
    gf: { minutes: number; label: string };
  };
};

/** A listing plus everything the UI derives from it. */
export type Item = {
  listing: Listing;
  c: Commute;
  /** Curated gallery (unit shots + floor plans). */
  photos: string[];
  /** Apartment interiors only. */
  unitPhotos: string[];
  /** Floor plan drawings for this unit. */
  floorPlans: string[];
  custom: boolean;
};

export type Neighborhood =
  | 'Greenpoint'
  | 'Williamsburg'
  | 'Fort Greene'
  | 'Downtown Brooklyn'
  | 'Cobble Hill'
  | 'Carroll Gardens'
  | 'Upper East Side'
  | 'FiDi';

export type HeatMode = 'combined' | 'me' | 'gf';
export type BaseMap = 'light' | 'dark' | 'osm';

export type AppState = {
  maxBudget: number;
  maxCommute: number;
  areas: Neighborhood[];
  shortlistOnly: boolean;
  shortlist: string[];
  notes: Record<string, string>;
  heatOn: boolean;
  heatMode: HeatMode;
  heatOpacity: number;
  baseMap: BaseMap;
  showG: boolean;
  lineToggles: Record<string, boolean>;
  /** Listings added via the in-app modal (persisted + shared via the URL). */
  custom: Listing[];
};
