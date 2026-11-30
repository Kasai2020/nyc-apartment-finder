import { AREA_COLORS } from '../config';
import { unitLabel } from '../lib/photos';
import type { Item } from '../types';
import { CommuteChip, formatPrice, HeartIcon, Photo } from './ui';

type Props = {
  item: Item;
  active: boolean;
  shortlisted: boolean;
  hasNote: boolean;
  onSelect: () => void;
  onToggleShortlist: () => void;
  onHover?: (hovering: boolean) => void;
};

export default function ListingCard({ item, active, shortlisted, hasNote, onSelect, onToggleShortlist, onHover }: Props) {
  const { listing: l, c, unitPhotos, floorPlans, photos } = item;
  const unit = unitLabel(l);
  const thumb = unitPhotos[0] ? [unitPhotos[0], ...photos] : photos;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => e.key === 'Enter' && onSelect()}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      className={`group flex cursor-pointer gap-3 rounded-xl border bg-white p-2.5 transition hover:shadow-card ${
        active ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'
      }`}
    >
      <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-lg bg-slate-100">
        <Photo srcs={thumb} alt={l.name} className="h-full w-full transition group-hover:scale-105" />
        <div className="absolute bottom-1 left-1 right-1 flex justify-between gap-1">
          {floorPlans.length > 0 && (
            <span className="rounded bg-blue-600/90 px-1 text-[10px] font-semibold text-white">Plan</span>
          )}
          {unitPhotos.length > 0 && (
            <span className="ml-auto rounded bg-black/60 px-1 text-[10px] font-medium text-white">
              {unitPhotos.length} unit
            </span>
          )}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-slate-900">{formatPrice(l.priceMin, l.priceMax)}</div>
            <div className="truncate text-sm font-medium text-slate-700">
              {l.name}
              {unit ? <span className="text-blue-600"> {unit}</span> : null}
            </div>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleShortlist();
            }}
            className={`rounded-full p-1 transition ${shortlisted ? 'text-rose-500' : 'text-slate-300 hover:text-rose-400'}`}
            aria-label={shortlisted ? 'Remove from shortlist' : 'Add to shortlist'}
          >
            <HeartIcon filled={shortlisted} />
          </button>
        </div>

        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
          <span className="h-2 w-2 rounded-full" style={{ background: AREA_COLORS[l.neighborhood] }} />
          {l.neighborhood}
          {l.status === 'watch' && <span className="rounded bg-slate-100 px-1 text-[10px] font-semibold text-slate-500">WATCH</span>}
          {item.custom && <span className="rounded bg-violet-100 px-1 text-[10px] font-semibold text-violet-600">ADDED</span>}
          {hasNote && <span title="Has notes">📝</span>}
        </div>

        <div className="mt-1.5 flex flex-wrap gap-1">
          <CommuteChip who="Me" minutes={c.me.minutes} />
          <CommuteChip who="GF" minutes={c.gf.minutes} />
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {c.weeklyHours}h/wk
          </span>
        </div>
      </div>
    </div>
  );
}
