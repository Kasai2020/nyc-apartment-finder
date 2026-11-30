import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useMap } from 'react-leaflet';
import { computeRoute, isReachable, STATIONS } from '../lib/commute';
import { heatRgb } from '../lib/heat';
import { OFFICE_GF, OFFICE_ME, WEIGHT_GF, WEIGHT_ME } from '../config';
import type { HeatMode } from '../types';

const CELL = 6; // screen pixels per sample
const NYC = { s: 40.56, n: 40.9, w: -74.06, e: -73.84 };

// Route results are cached on a ~10 m lattice so panning back is instant.
// Each sample is [myMinutes, gfMinutes, alpha 0..1].
const cache = new Map<string, [number, number, number] | null>();

/** Fade out as the walk to the nearest station approaches the 22-minute limit. */
function edgeAlpha(walkMin: number): number {
  return Math.max(0, Math.min(1, (22 - walkMin) / 8));
}

function sample(lat: number, lng: number): [number, number, number] | null {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let value: [number, number, number] | null = null;
  if (lat > NYC.s && lat < NYC.n && lng > NYC.w && lng < NYC.e) {
    const p = { lat, lng };
    const me = computeRoute(p, OFFICE_ME, STATIONS);
    const gf = computeRoute(p, OFFICE_GF, STATIONS);
    if (isReachable(me) && isReachable(gf)) {
      const a = Math.min(me.mode === 'walk' ? 1 : edgeAlpha(me.walkMin), gf.mode === 'walk' ? 1 : edgeAlpha(gf.walkMin));
      if (a > 0) value = [me.minutes, gf.minutes, a];
    }
  }
  if (cache.size > 400_000) cache.clear();
  cache.set(key, value);
  return value;
}

type Props = { mode: HeatMode; opacity: number; visible: boolean };

export default function HeatmapLayer({ mode, opacity, visible }: Props) {
  const map = useMap();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    const pane = map.getPane('heat') ?? map.createPane('heat');
    pane.style.zIndex = '350';
    pane.style.pointerEvents = 'none';

    const canvas = L.DomUtil.create('canvas', 'heat-canvas') as HTMLCanvasElement;
    canvas.style.position = 'absolute';
    canvas.style.transition = 'opacity 120ms';
    pane.appendChild(canvas);
    canvasRef.current = canvas;

    const low = document.createElement('canvas');

    const draw = () => {
      const size = map.getSize();
      const topLeft = map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(canvas, topLeft);
      canvas.width = size.x;
      canvas.height = size.y;

      const cols = Math.ceil(size.x / CELL) + 1;
      const rows = Math.ceil(size.y / CELL) + 1;
      low.width = cols;
      low.height = rows;
      const lctx = low.getContext('2d')!;
      const img = lctx.createImageData(cols, rows);
      const m = modeRef.current;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const ll = map.containerPointToLatLng([x * CELL, y * CELL]);
          const v = sample(ll.lat, ll.lng);
          const i = (y * cols + x) * 4;
          if (!v) {
            img.data[i + 3] = 0;
            continue;
          }
          const score =
            m === 'me' ? v[0] : m === 'gf' ? v[1] : (WEIGHT_ME * v[0] + WEIGHT_GF * v[1]) / (WEIGHT_ME + WEIGHT_GF);
          const [r, g, b] = heatRgb(score);
          img.data[i] = r;
          img.data[i + 1] = g;
          img.data[i + 2] = b;
          img.data[i + 3] = Math.round(255 * v[2]);
        }
      }
      lctx.putImageData(img, 0, 0);

      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, size.x, size.y);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(low, 0, 0, cols * CELL, rows * CELL);
      canvas.style.visibility = 'visible';
    };

    const hide = () => {
      canvas.style.visibility = 'hidden';
    };

    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };

    map.on('zoomstart', hide);
    map.on('moveend zoomend resize', schedule);
    (canvas as HTMLCanvasElement & { redraw?: () => void }).redraw = schedule;
    schedule();

    return () => {
      cancelAnimationFrame(raf);
      map.off('zoomstart', hide);
      map.off('moveend zoomend resize', schedule);
      canvas.remove();
      canvasRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const c = canvasRef.current as (HTMLCanvasElement & { redraw?: () => void }) | null;
    c?.redraw?.();
  }, [mode]);

  useEffect(() => {
    if (canvasRef.current) {
      canvasRef.current.style.opacity = visible ? String(opacity) : '0';
    }
  }, [opacity, visible]);

  return null;
}
