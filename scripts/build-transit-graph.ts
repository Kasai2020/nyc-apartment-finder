/**
 * Builds src/data/stations.json from the official MTA subway GTFS static feed
 * (no API key). Subway only: the subway feed contains no bus routes.
 *
 *   npm run build:transit
 *
 * Model (weekday AM peak, 07:45–09:15 window around 8:30):
 *  - One "platform" node per (station, route, direction) and one node per station.
 *  - Ride edges between consecutive stops = average scheduled run time in the window.
 *  - Board edge (station -> platform) = half the measured headway (+1 min to reach
 *    the platform). Low-frequency lines like the G pay a correspondingly bigger wait.
 *  - Alight edge (platform -> station) = 0.
 *  - Station <-> station transfer edges from transfers.txt (min_transfer_time),
 *    plus a flat transfer penalty.
 *  - Destination: stations within ~1.2 km of each office, with an egress walk.
 * A reverse Dijkstra from each office yields door-to-door minutes from every
 * station, plus the first line boarded and the number of transfers.
 */
import AdmZip from 'adm-zip';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts/.gtfs-cache');
const OUT = join(ROOT, 'src/data/stations.json');
const FEED_URL = 'https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip';

const WINDOW_START = 7 * 3600 + 45 * 60;
const WINDOW_END = 9 * 3600 + 15 * 60;
const PLATFORM_ACCESS_MIN = 1;
const TRANSFER_PENALTY_MIN = 2;
const WALK_M_PER_MIN = 80;
const GRID_FACTOR = 1.28;
const EGRESS_MAX_M = 1200;

const OFFICES = {
  me: { lat: 40.6869, lng: -73.9809 },
  gf: { lat: 40.7534, lng: -73.9768 },
} as const;

// ---------- helpers ----------
function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const header = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = splitLine(line);
    const row: Record<string, string> = {};
    header.forEach((h, i) => (row[h] = cells[i] ?? ''));
    return row;
  });
}

function splitLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

const toSec = (t: string) => {
  const [h, m, s] = t.split(':').map(Number);
  return h * 3600 + m * 60 + (s || 0);
};

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat);
  const dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Map GTFS route ids to rider-facing names (6X -> 6, GS/FS/H -> S, ...). */
function lineName(routeId: string, short: string): string {
  const id = (short || routeId).toUpperCase();
  if (['GS', 'FS', 'H'].includes(id)) return 'S';
  if (id.endsWith('X') && id.length === 2) return id[0];
  return id;
}

class MinHeap {
  private a: [number, number][] = [];
  push(d: number, n: number) {
    const a = this.a;
    a.push([d, n]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): [number, number] | undefined {
    const a = this.a;
    if (!a.length) return undefined;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
  get size() {
    return this.a.length;
  }
}

// ---------- load feed ----------
async function loadFeed(): Promise<AdmZip> {
  mkdirSync(CACHE, { recursive: true });
  const zipPath = join(CACHE, 'gtfs_subway.zip');
  const fresh = existsSync(zipPath) && Date.now() - statSync(zipPath).mtimeMs < 7 * 864e5;
  if (!fresh) {
    console.log(`Downloading ${FEED_URL} …`);
    const res = await fetch(FEED_URL);
    if (!res.ok) throw new Error(`GTFS download failed: HTTP ${res.status}`);
    writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()));
  } else {
    console.log('Using cached GTFS feed (<7 days old).');
  }
  return new AdmZip(zipPath);
}

async function main() {
  const zip = await loadFeed();
  const read = (name: string) => {
    const e = zip.getEntry(name);
    return e ? parseCsv(e.getData().toString('utf8')) : [];
  };

  const stops = read('stops.txt');
  const routes = read('routes.txt');
  const trips = read('trips.txt');
  const calendar = read('calendar.txt');
  const calendarDates = read('calendar_dates.txt');
  const transfers = read('transfers.txt');
  console.log(`stops ${stops.length}, routes ${routes.length}, trips ${trips.length}`);

  // Parent stations
  type St = { id: string; name: string; lat: number; lng: number; lines: Set<string> };
  const stations = new Map<string, St>();
  const parentOf = new Map<string, string>();
  for (const s of stops) {
    if (s.location_type === '1' || !s.parent_station) {
      if (s.location_type === '1' || !stations.has(s.stop_id)) {
        stations.set(s.stop_id, { id: s.stop_id, name: s.stop_name, lat: +s.stop_lat, lng: +s.stop_lon, lines: new Set() });
      }
    }
  }
  for (const s of stops) parentOf.set(s.stop_id, s.parent_station || s.stop_id);

  const routeName = new Map(routes.map((r) => [r.route_id, lineName(r.route_id, r.route_short_name)]));

  // Weekday services
  const weekday = new Set(
    calendar.filter((c) => c.wednesday === '1' && c.saturday === '0' && c.sunday === '0').map((c) => c.service_id),
  );
  if (!weekday.size && calendarDates.length) {
    const byDate = new Map<string, Set<string>>();
    for (const d of calendarDates) {
      if (d.exception_type !== '1') continue;
      const day = new Date(`${d.date.slice(0, 4)}-${d.date.slice(4, 6)}-${d.date.slice(6, 8)}T12:00:00Z`).getUTCDay();
      if (day !== 3) continue;
      if (!byDate.has(d.date)) byDate.set(d.date, new Set());
      byDate.get(d.date)!.add(d.service_id);
    }
    const first = [...byDate.keys()].sort()[0];
    byDate.get(first)?.forEach((s) => weekday.add(s));
  }
  console.log(`weekday service ids: ${[...weekday].join(', ') || '(none found)'}`);

  const tripInfo = new Map<string, { route: string; dir: string }>();
  for (const t of trips) {
    if (weekday.size && !weekday.has(t.service_id)) continue;
    tripInfo.set(t.trip_id, { route: t.route_id, dir: t.direction_id || '0' });
  }

  // Stream stop_times grouped by trip
  console.log('Parsing stop_times.txt …');
  const stEntry = zip.getEntry('stop_times.txt');
  if (!stEntry) throw new Error('stop_times.txt missing from feed');
  const lines = stEntry.getData().toString('utf8').split(/\r?\n/);
  const hdr = splitLine(lines[0].replace(/^\uFEFF/, ''));
  const iTrip = hdr.indexOf('trip_id');
  const iDep = hdr.indexOf('departure_time');
  const iArr = hdr.indexOf('arrival_time');
  const iStop = hdr.indexOf('stop_id');
  const iSeq = hdr.indexOf('stop_sequence');
  const byTrip = new Map<string, { seq: number; stop: string; arr: number; dep: number }[]>();
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const c = lines[i].split(',');
    const trip = c[iTrip];
    if (!tripInfo.has(trip)) continue;
    let arr = byTrip.get(trip);
    if (!arr) byTrip.set(trip, (arr = []));
    arr.push({ seq: +c[iSeq], stop: parentOf.get(c[iStop]) ?? c[iStop], arr: toSec(c[iArr]), dep: toSec(c[iDep]) });
  }

  // Aggregate ride times + departures per platform within the window
  const rideSum = new Map<string, { sum: number; n: number; from: string; to: string }>();
  const departures = new Map<string, number>();
  const platform = (station: string, route: string, dir: string) => `${station}|${route}|${dir}`;

  for (const [trip, st] of byTrip) {
    const { route, dir } = tripInfo.get(trip)!;
    st.sort((a, b) => a.seq - b.seq);
    for (let i = 0; i < st.length; i++) {
      const s = st[i];
      stations.get(s.stop)?.lines.add(routeName.get(route) ?? route);
      if (s.dep < WINDOW_START || s.dep > WINDOW_END) continue;
      const p = platform(s.stop, route, dir);
      departures.set(p, (departures.get(p) ?? 0) + 1);
      if (i + 1 < st.length) {
        const nx = st[i + 1];
        const key = `${p}>${nx.stop}`;
        const e = rideSum.get(key) ?? { sum: 0, n: 0, from: p, to: platform(nx.stop, route, dir) };
        e.sum += Math.max(30, nx.arr - s.dep);
        e.n++;
        rideSum.set(key, e);
      }
    }
  }

  // ---------- graph ----------
  const ids = new Map<string, number>();
  const names: string[] = [];
  const node = (k: string) => {
    let i = ids.get(k);
    if (i === undefined) {
      i = names.length;
      ids.set(k, i);
      names.push(k);
    }
    return i;
  };
  type Edge = { to: number; w: number; kind: 'ride' | 'board' | 'alight' | 'xfer'; route?: string };
  const fwd: Edge[][] = [];
  const add = (a: number, b: number, w: number, kind: Edge['kind'], route?: string) => {
    (fwd[a] ??= []).push({ to: b, w, kind, route });
    fwd[b] ??= [];
  };

  for (const id of stations.keys()) node(`S:${id}`);

  const windowMin = (WINDOW_END - WINDOW_START) / 60;
  for (const [p, count] of departures) {
    const [station, route] = p.split('|');
    const headway = windowMin / count;
    const wait = Math.min(headway / 2, 15) + PLATFORM_ACCESS_MIN;
    const P = node(`P:${p}`);
    const S = node(`S:${station}`);
    add(S, P, wait, 'board', route);
    add(P, S, 0, 'alight', route);
  }
  for (const e of rideSum.values()) {
    add(node(`P:${e.from}`), node(`P:${e.to}`), e.sum / e.n / 60, 'ride', e.from.split('|')[1]);
  }
  for (const t of transfers) {
    const a = parentOf.get(t.from_stop_id) ?? t.from_stop_id;
    const b = parentOf.get(t.to_stop_id) ?? t.to_stop_id;
    if (a === b || !stations.has(a) || !stations.has(b)) continue;
    const mins = (+t.min_transfer_time || 180) / 60 + TRANSFER_PENALTY_MIN;
    add(node(`S:${a}`), node(`S:${b}`), mins, 'xfer');
  }

  // reverse adjacency
  const rev: { from: number; w: number }[][] = names.map(() => []);
  fwd.forEach((edges, a) => edges?.forEach((e) => rev[e.to].push({ from: a, w: e.w })));

  // ---------- reverse Dijkstra per office ----------
  function solve(office: { lat: number; lng: number }) {
    const dist = new Float64Array(names.length).fill(Infinity);
    const next = new Int32Array(names.length).fill(-1);
    const heap = new MinHeap();
    for (const st of stations.values()) {
      const m = haversine(st, office) * GRID_FACTOR;
      if (m > EGRESS_MAX_M) continue;
      const i = ids.get(`S:${st.id}`)!;
      dist[i] = m / WALK_M_PER_MIN;
      heap.push(dist[i], i);
    }
    while (heap.size) {
      const [d, u] = heap.pop()!;
      if (d > dist[u]) continue;
      for (const { from, w } of rev[u]) {
        const nd = d + w;
        if (nd < dist[from]) {
          dist[from] = nd;
          next[from] = u;
          heap.push(nd, from);
        }
      }
    }
    return { dist, next };
  }

  function describe(start: number, next: Int32Array) {
    let board: string | null = null;
    let boardings = 0;
    let u = start;
    let guard = 0;
    while (next[u] !== -1 && guard++ < 500) {
      const v = next[u];
      const e = fwd[u]?.find((x) => x.to === v);
      if (e?.kind === 'board') {
        boardings++;
        if (!board) board = routeName.get(e.route!) ?? e.route!;
      }
      u = v;
    }
    return { board: board ?? 'Walk', transfers: Math.max(0, boardings - 1) };
  }

  const me = solve(OFFICES.me);
  const gf = solve(OFFICES.gf);

  const out = [];
  for (const st of stations.values()) {
    if (!st.lines.size) continue; // no weekday service
    const i = ids.get(`S:${st.id}`)!;
    if (!isFinite(me.dist[i]) || !isFinite(gf.dist[i])) continue;
    out.push({
      id: st.id,
      name: st.name,
      lat: +st.lat.toFixed(5),
      lng: +st.lng.toFixed(5),
      lines: [...st.lines].sort(),
      me: { min: Math.round(me.dist[i]), ...describe(i, me.next) },
      gf: { min: Math.round(gf.dist[i]), ...describe(i, gf.next) },
    });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(OUT, JSON.stringify(out) + '\n');

  const sample = ['Greenpoint Av', 'Nassau Av', 'Bedford Av', '86 St', 'Wall St', 'Carroll St'];
  for (const s of out.filter((o) => sample.includes(o.name))) {
    console.log(`${s.name.padEnd(16)} [${s.lines.join('')}]  me ${s.me.min}m via ${s.me.board} (+${s.me.transfers})  gf ${s.gf.min}m via ${s.gf.board} (+${s.gf.transfers})`);
  }
  console.log(`\nWrote ${out.length} stations to src/data/stations.json`);
  console.log('Next: npm run commutes  (refresh listing commute snapshots)');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
