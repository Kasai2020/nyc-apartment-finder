import { HEAT_STOPS } from '../config';

export function heatRgb(min: number): [number, number, number] {
  if (min <= HEAT_STOPS[0].min) return HEAT_STOPS[0].color;
  for (let i = 1; i < HEAT_STOPS.length; i++) {
    const a = HEAT_STOPS[i - 1];
    const b = HEAT_STOPS[i];
    if (min <= b.min) {
      const t = (min - a.min) / (b.min - a.min);
      return [
        Math.round(a.color[0] + (b.color[0] - a.color[0]) * t),
        Math.round(a.color[1] + (b.color[1] - a.color[1]) * t),
        Math.round(a.color[2] + (b.color[2] - a.color[2]) * t),
      ];
    }
  }
  return HEAT_STOPS[HEAT_STOPS.length - 1].color;
}

export function heatColor(min: number): string {
  const [r, g, b] = heatRgb(min);
  return `rgb(${r},${g},${b})`;
}

/** Tailwind-ish badge classes for a commute in minutes. */
export function commuteTone(min: number): string {
  if (min <= 18) return 'bg-emerald-100 text-emerald-800';
  if (min <= 28) return 'bg-lime-100 text-lime-800';
  if (min <= 38) return 'bg-amber-100 text-amber-800';
  if (min <= 50) return 'bg-orange-100 text-orange-800';
  return 'bg-red-100 text-red-800';
}
