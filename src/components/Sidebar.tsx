import type { AppState, Item } from '../types';
import Filters, { type SortKey } from './Filters';
import ListingCard from './ListingCard';

type Props = {
  state: AppState;
  update: (patch: Partial<AppState>) => void;
  items: Item[];
  totalCount: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  toggleShortlist: (id: string) => void;
  sort: SortKey;
  setSort: (s: SortKey) => void;
  onShare: () => void;
  onAdd: () => void;
};

export default function Sidebar({
  state,
  update,
  items,
  totalCount,
  selectedId,
  onSelect,
  onHover,
  toggleShortlist,
  sort,
  setSort,
  onShare,
  onAdd,
}: Props) {
  return (
    <div className="flex h-full flex-col bg-slate-50">
      <div className="border-b border-slate-200 bg-white px-4 pb-4 pt-4">
        <div className="mb-3 hidden items-center justify-between md:flex">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-900">NYC 1BR Finder</h1>
            <p className="text-xs text-slate-500">Walk + subway commutes · 25 Flatbush & Grand Central</p>
          </div>
        </div>
        <div className="mb-4 hidden gap-2 md:flex">
          <button
            onClick={onShare}
            className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            Copy share link
          </button>
          <button
            onClick={onAdd}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            + Add listing
          </button>
        </div>
        <Filters state={state} update={update} sort={sort} setSort={setSort} />
      </div>

      <div className="flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-500">
        <span>
          {items.length} of {totalCount} buildings
        </span>
        <span>{state.shortlist.length} shortlisted ♥</span>
      </div>

      <div className="scroll-thin flex-1 space-y-2 overflow-y-auto px-3 pb-24 md:pb-4">
        {items.map((it) => (
          <ListingCard
            key={it.listing.id}
            item={it}
            active={it.listing.id === selectedId}
            shortlisted={state.shortlist.includes(it.listing.id)}
            hasNote={!!state.notes[it.listing.id]?.trim()}
            onSelect={() => onSelect(it.listing.id)}
            onToggleShortlist={() => toggleShortlist(it.listing.id)}
            onHover={(h) => onHover(h ? it.listing.id : null)}
          />
        ))}
        {items.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No listings match. Try raising the budget or commute limit.
          </div>
        )}
      </div>
    </div>
  );
}
