import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { CircleMarker, MapContainer, Marker, Pane, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { BASEMAPS, MAP_CENTER, MAP_ZOOM, OFFICES } from '../config';
import { G_LINE, OTHER_LINES, type SubwayLine } from '../lib/subwayLines';
import type { AppState, Item } from '../types';
import HeatmapLayer from './HeatmapLayer';
import { pillPrice } from './ui';

type LatLng = { lat: number; lng: number };

type Props = {
  state: AppState;
  items: Item[];
  selectedId: string | null;
  hoverId: string | null;
  onSelect: (id: string) => void;
  pin: LatLng | null;
  setPin: (p: LatLng | null) => void;
  visible: boolean;
};

const officeIcon = (color: string, glyph: string) =>
  L.divIcon({
    className: '',
    iconSize: [0, 0],
    html: `<div class="office-pin" style="background:${color}"><span>${glyph}</span></div>`,
  });

const OFFICE_ICONS = {
  me: officeIcon('#2563eb', '★'),
  gf: officeIcon('#db2777', '♥'),
};

function priceIcon(item: Item, active: boolean, shortlisted: boolean) {
  const cls = ['price-pill', shortlisted && 'is-short', active && 'is-active'].filter(Boolean).join(' ');
  return L.divIcon({
    className: '',
    iconSize: [0, 0],
    html: `<div class="${cls}">${pillPrice(item.listing.priceMin)}${shortlisted ? ' ♥' : ''}</div>`,
  });
}

function ClickToInspect({ setPin }: { setPin: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      setPin({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

function FocusSelected({ item }: { item: Item | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (!item) return;
    const ll = L.latLng(item.listing.lat, item.listing.lng);
    const padded = map.getBounds().pad(-0.15);
    if (!padded.contains(ll)) map.flyTo(ll, Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [item, map]);
  return null;
}

// Fits once, the first time the map has a real size (on mobile it starts hidden at 0×0).
// Later filter changes shouldn't yank the map around.
function FitOnFirstShow({ items, visible }: { items: Item[]; visible: boolean }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => {
      map.invalidateSize();
      if (fitted.current || map.getSize().x === 0) return;
      fitted.current = true;
      const pts = [...items.map((i) => [i.listing.lat, i.listing.lng]), ...OFFICES.map((o) => [o.lat, o.lng])] as [number, number][];
      if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 14 });
    }, 50);
    return () => clearTimeout(t);
  }, [visible, map, items]);
  return null;
}

function LineLayer({ line }: { line: SubwayLine }) {
  const positions = line.stops.map((s) => [s.lat, s.lng] as [number, number]);
  return (
    <>
      <Polyline positions={positions} pathOptions={{ color: '#fff', weight: 8, opacity: 0.9 }} interactive={false} />
      <Polyline positions={positions} pathOptions={{ color: line.color, weight: 5, opacity: 0.95 }} interactive={false} />
      {line.stops.map((s) => (
        <CircleMarker
          key={`${line.id}-${s.name}`}
          center={[s.lat, s.lng]}
          radius={4.5}
          pathOptions={{ color: line.color, weight: 2.5, fillColor: '#fff', fillOpacity: 1 }}
          bubblingMouseEvents={false}
        >
          <Tooltip direction="top" offset={[0, -4]}>
            <span className="font-semibold">{s.name}</span> · {line.label}
          </Tooltip>
        </CircleMarker>
      ))}
    </>
  );
}

export default function MapView({ state, items, selectedId, hoverId, onSelect, pin, setPin, visible }: Props) {
  const base = BASEMAPS[state.baseMap];
  const selected = items.find((i) => i.listing.id === selectedId);

  const markers = useMemo(
    () =>
      items.map((it) => {
        const active = it.listing.id === selectedId || it.listing.id === hoverId;
        const short = state.shortlist.includes(it.listing.id);
        return { it, active, icon: priceIcon(it, active, short) };
      }),
    [items, selectedId, hoverId, state.shortlist],
  );

  return (
    <MapContainer
      center={MAP_CENTER}
      zoom={MAP_ZOOM}
      minZoom={10}
      maxZoom={18}
      zoomControl={false}
      className={`h-full w-full ${base.dark ? 'leaflet-dark' : ''}`}
    >
      <TileLayer key={state.baseMap} url={base.url} attribution={base.attribution} maxNativeZoom={16} maxZoom={19} />
      <HeatmapLayer mode={state.heatMode} opacity={state.heatOpacity} visible={state.heatOn} />
      {base.labels && (
        <Pane name="labels" style={{ zIndex: 380, pointerEvents: 'none' }}>
          <TileLayer key={`${state.baseMap}-labels`} url={base.labels} maxNativeZoom={16} maxZoom={19} />
        </Pane>
      )}

      {state.showG && <LineLayer line={G_LINE} />}
      {OTHER_LINES.filter((l) => state.lineToggles[l.id]).map((l) => (
        <LineLayer key={l.id} line={l} />
      ))}

      {OFFICES.map((o) => (
        <Marker key={o.id} position={[o.lat, o.lng]} icon={OFFICE_ICONS[o.id]} zIndexOffset={1000}>
          <Tooltip direction="top" offset={[0, -28]}>
            <div className="font-semibold">{o.label}</div>
            <div className="text-xs">
              {o.address} · {o.daysPerWeek}×/week
            </div>
          </Tooltip>
        </Marker>
      ))}

      {markers.map(({ it, active, icon }) => (
        <Marker
          key={it.listing.id}
          position={[it.listing.lat, it.listing.lng]}
          icon={icon}
          zIndexOffset={active ? 2000 : 0}
          eventHandlers={{ click: () => onSelect(it.listing.id) }}
        >
          <Tooltip direction="top" offset={[0, -14]}>
            <div className="font-semibold">{it.listing.name}</div>
            <div className="text-xs">
              Me {it.c.me.minutes}m · GF {it.c.gf.minutes}m
            </div>
          </Tooltip>
        </Marker>
      ))}

      {pin && (
        <CircleMarker
          center={[pin.lat, pin.lng]}
          radius={8}
          interactive={false}
          pathOptions={{ color: '#fff', weight: 3, fillColor: '#0f172a', fillOpacity: 1 }}
        />
      )}

      <ClickToInspect setPin={setPin} />
      <FitOnFirstShow items={items} visible={visible} />
      <FocusSelected item={selected} />
    </MapContainer>
  );
}
