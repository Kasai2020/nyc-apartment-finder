import { useEffect, useState } from 'react';
import { LINE_COLORS } from '../lib/subwayLines';
import { commuteTone } from '../lib/heat';

/** Renders the first photo that loads; shows a neutral tile if none do. */
export function Photo({
  srcs,
  alt,
  className = '',
  onClick,
}: {
  srcs: string[];
  alt: string;
  className?: string;
  onClick?: () => void;
}) {
  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [srcs.join('|')]);
  const src = srcs[idx];

  if (!src) {
    return (
      <div
        className={`grid place-items-center bg-gradient-to-br from-slate-200 to-slate-300 text-slate-500 ${className}`}
        onClick={onClick}
      >
        <span className="text-xs font-medium">No photo</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={`object-cover ${className}`}
      onError={() => setIdx((i) => i + 1)}
      onClick={onClick}
    />
  );
}

export function LineBadge({ line, size = 'sm' }: { line: string; size?: 'sm' | 'md' }) {
  const parts = line.split('/');
  return (
    <span className="inline-flex gap-0.5">
      {parts.map((p) => {
        const c = LINE_COLORS[p] ?? { bg: '#64748b', fg: '#fff' };
        return (
          <span
            key={p}
            className={`inline-grid place-items-center rounded-full font-bold leading-none ${
              size === 'md' ? 'h-6 w-6 text-xs' : 'h-[18px] w-[18px] text-[10px]'
            }`}
            style={{ background: c.bg, color: c.fg }}
          >
            {p}
          </span>
        );
      })}
    </span>
  );
}

export function CommuteChip({ who, minutes }: { who: string; minutes: number }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${commuteTone(minutes)}`}>
      <span className="opacity-70">{who}</span>
      {minutes}m
    </span>
  );
}

export function HeartIcon({ filled, className = 'h-5 w-5' }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
      />
    </svg>
  );
}

export function formatPrice(min: number, max: number): string {
  const k = (n: number) => `$${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  if (min === max) return `$${min.toLocaleString()}`;
  return `${k(min)}–${k(max)}`;
}

export function pillPrice(min: number): string {
  return `$${(min / 1000).toFixed(1)}k`;
}
