import { AREA_COLORS } from '../config';
import { unitLabel } from '../lib/photos';
import type { Item } from '../types';
import PhotoCarousel from './PhotoCarousel';
import RouteBreakdown from './RouteBreakdown';
import { formatPrice, HeartIcon } from './ui';

type Props = {
  item: Item;
  shortlisted: boolean;
  note: string;
  onToggleShortlist: () => void;
  onNote: (text: string) => void;
  onClose: () => void;
  onDelete?: () => void;
};

export default function DetailDrawer({ item, shortlisted, note, onToggleShortlist, onNote, onClose, onDelete }: Props) {
  const { listing: l, c, unitPhotos, floorPlans } = item;
  const unit = unitLabel(l);

  return (
    <div className="fixed inset-0 z-[2000] flex animate-slide-up flex-col bg-white md:left-auto md:w-[440px] md:animate-fade-in md:border-l md:border-slate-200 md:shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <div className="truncate text-base font-bold text-slate-900">
            {l.name}
            {unit ? <span className="ml-1.5 font-semibold text-blue-600">{unit}</span> : null}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="h-2 w-2 rounded-full" style={{ background: AREA_COLORS[l.neighborhood] }} />
            {l.neighborhood} · {l.address}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={onToggleShortlist}
            className={`rounded-full p-2 transition ${shortlisted ? 'bg-rose-50 text-rose-500' : 'text-slate-400 hover:bg-slate-100'}`}
            aria-label="Shortlist"
          >
            <HeartIcon filled={shortlisted} className="h-6 w-6" />
          </button>
          <button onClick={onClose} className="rounded-full p-2 text-xl leading-none text-slate-400 hover:bg-slate-100" aria-label="Close">
            ✕
          </button>
        </div>
      </div>

      <div className="scroll-thin flex-1 space-y-5 overflow-y-auto p-4 pb-10">
        <section>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
            This 1BR · unit photos
            {unitPhotos.length ? ` · ${unitPhotos.length}` : ''}
          </h3>
          <PhotoCarousel photos={unitPhotos.length ? unitPhotos : item.photos} alt={`${l.name} ${unit ?? ''} unit`} />
        </section>

        {floorPlans.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              Floor plan{floorPlans.length > 1 ? `s · ${floorPlans.length}` : ''}
            </h3>
            <div className="grid gap-2">
              {floorPlans.map((src, i) => (
                <a
                  key={src}
                  href={src}
                  target="_blank"
                  rel="noreferrer"
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                >
                  <img
                    src={src}
                    alt={`${l.name} floor plan ${i + 1}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="mx-auto max-h-72 w-full object-contain p-2"
                  />
                </a>
              ))}
            </div>
          </section>
        )}

        <div className="flex items-end justify-between">
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{formatPrice(l.priceMin, l.priceMax)}</div>
            <div className="text-sm text-slate-500">
              1 bed · 1 bath
              {unit ? ` · ${unit}` : ''}
              {l.asOf ? ` · checked ${l.asOf}` : ''}
            </div>
          </div>
          {l.status === 'watch' ? (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Watchlist</span>
          ) : (
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">Available 1BR</span>
          )}
        </div>

        {l.note && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{l.note}</p>}

        <a
          href={l.streetEasyUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-2 rounded-lg bg-[#0041d9] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0034ad]"
        >
          View this unit on StreetEasy ↗
        </a>

        <section>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Commute · walking + subway, 8:30 AM</h3>
          <RouteBreakdown c={c} />
        </section>

        {l.highlights.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Highlights</h3>
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {l.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-sm text-slate-700">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                  {h}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Your notes</h3>
          <textarea
            value={note}
            onChange={(e) => onNote(e.target.value)}
            rows={3}
            placeholder="Tour times, broker name, dealbreakers…"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400"
          />
        </section>

        {onDelete && (
          <button
            onClick={onDelete}
            className="w-full rounded-lg border border-rose-200 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
          >
            Remove custom listing
          </button>
        )}
      </div>
    </div>
  );
}
