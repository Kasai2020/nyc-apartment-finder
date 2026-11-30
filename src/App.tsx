import { useCallback, useEffect, useMemo, useState } from 'react';
import AddListingModal from './components/AddListingModal';
import DetailDrawer from './components/DetailDrawer';
import type { SortKey } from './components/Filters';
import InspectorCard from './components/InspectorCard';
import MapControls, { Legend } from './components/MapControls';
import MapView from './components/MapView';
import Sidebar from './components/Sidebar';
import listingData from './data/listings.json';
import { computeCommute, scoreForMode } from './lib/commute';
import { hasWorkingPhotos, listingMedia } from './lib/photos';
import { loadState, saveState, shareUrl } from './lib/state';
import type { AppState, Item, Listing } from './types';

const BASE_LISTINGS = listingData as unknown as Listing[];

type LatLng = { lat: number; lng: number };

export default function App() {
  const [state, setState] = useState<AppState>(loadState);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [pin, setPin] = useState<LatLng | null>(null);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [adding, setAdding] = useState(false);
  const [sort, setSort] = useState<SortKey>('combined');
  const [toast, setToast] = useState<string | null>(null);

  const update = useCallback((patch: Partial<AppState>) => setState((s) => ({ ...s, ...patch })), []);

  // Persist to localStorage + URL hash (debounced so slider drags stay smooth).
  useEffect(() => {
    const t = setTimeout(() => saveState(state), 250);
    return () => clearTimeout(t);
  }, [state]);

  // Follow back/forward or a pasted share link without a reload.
  useEffect(() => {
    const onHash = () => setState(loadState());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const allItems: Item[] = useMemo(() => {
    const toItem = (l: Listing, custom: boolean): Item => {
      const media = listingMedia(l);
      return {
        listing: l,
        c: computeCommute({ lat: l.lat, lng: l.lng }),
        photos: media.all,
        unitPhotos: media.unit,
        floorPlans: media.floorPlans,
        custom,
      };
    };
    return [
      ...BASE_LISTINGS.filter(hasWorkingPhotos).map((l) => toItem(l, false)),
      ...state.custom.map((l) => toItem(l, true)),
    ];
  }, [state.custom]);

  const items = useMemo(() => {
    const filtered = allItems.filter(({ listing: l, c }) => {
      if (l.priceMin > state.maxBudget) return false;
      if (!state.areas.includes(l.neighborhood)) return false;
      if (scoreForMode(c, state.heatMode) > state.maxCommute) return false;
      if (state.shortlistOnly && !state.shortlist.includes(l.id)) return false;
      return true;
    });
    const key = (it: Item) =>
      sort === 'price' ? it.listing.priceMin : sort === 'me' ? it.c.me.minutes : sort === 'gf' ? it.c.gf.minutes : it.c.combinedMin;
    return filtered.sort((a, b) => key(a) - key(b));
  }, [allItems, state, sort]);

  const selected = allItems.find((i) => i.listing.id === selectedId) ?? null;

  const toggleShortlist = (id: string) =>
    update({
      shortlist: state.shortlist.includes(id) ? state.shortlist.filter((x) => x !== id) : [...state.shortlist, id],
    });

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const share = async () => {
    const url = shareUrl(state);
    try {
      if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
        await navigator.share({ title: 'Our NYC apartment shortlist', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      flash('Share link copied: text it over!');
    } catch {
      window.prompt('Copy this link:', url);
    }
  };

  const selectListing = (id: string) => {
    setSelectedId(id);
    setPin(null);
  };

  return (
    <div className="flex h-full flex-col md:flex-row">
      {/* Mobile header */}
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2 md:hidden">
        <div>
          <div className="text-base font-extrabold tracking-tight text-slate-900">NYC 1BR Finder</div>
          <div className="text-[11px] text-slate-500">Flatbush · Grand Central</div>
        </div>
        <div className="flex gap-1.5">
          <button onClick={() => setAdding(true)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
            + Add
          </button>
          <button onClick={share} className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white">
            Share
          </button>
        </div>
      </header>

      <aside className={`${view === 'list' ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col md:flex md:w-[400px] md:flex-none md:border-r md:border-slate-200`}>
        <Sidebar
          state={state}
          update={update}
          items={items}
          totalCount={allItems.length}
          selectedId={selectedId}
          onSelect={selectListing}
          onHover={setHoverId}
          toggleShortlist={toggleShortlist}
          sort={sort}
          setSort={setSort}
          onShare={share}
          onAdd={() => setAdding(true)}
        />
      </aside>

      <main className={`${view === 'map' ? 'block' : 'hidden'} relative min-h-0 flex-1 md:block`}>
        <MapView
          state={state}
          items={items}
          selectedId={selectedId}
          hoverId={hoverId}
          onSelect={selectListing}
          pin={pin}
          setPin={(p) => {
            setPin(p);
            setSelectedId(null);
          }}
          visible={view === 'map'}
        />

        <div className="pointer-events-none absolute right-3 top-3 z-[1000] hidden md:block">
          <MapControls state={state} update={update} />
        </div>
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-[1000] flex justify-end md:hidden">
          <MapControls state={state} update={update} defaultOpen={false} />
        </div>

        <div className="pointer-events-none absolute bottom-20 right-3 z-[1000] md:bottom-6">
          {state.heatOn && <Legend mode={state.heatMode} />}
        </div>

        <div className="pointer-events-none absolute bottom-20 left-3 right-3 z-[1001] md:bottom-6 md:right-auto">
          {pin ? (
            <InspectorCard pin={pin} onClose={() => setPin(null)} onAddHere={() => setAdding(true)} />
          ) : (
            <div className="pointer-events-auto hidden rounded-lg bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-card md:inline-block">
              Click anywhere on the map to see both commutes from that spot
            </div>
          )}
        </div>

      </main>

      {selected && (
        <DetailDrawer
          item={selected}
          shortlisted={state.shortlist.includes(selected.listing.id)}
          note={state.notes[selected.listing.id] ?? ''}
          onToggleShortlist={() => toggleShortlist(selected.listing.id)}
          onNote={(text) => update({ notes: { ...state.notes, [selected.listing.id]: text } })}
          onClose={() => setSelectedId(null)}
          onDelete={
            selected.custom
              ? () => {
                  update({ custom: state.custom.filter((l) => l.id !== selected.listing.id) });
                  setSelectedId(null);
                }
              : undefined
          }
        />
      )}

      {/* Mobile list/map toggle */}
      <nav className="fixed bottom-4 left-1/2 z-[1500] flex -translate-x-1/2 rounded-full bg-slate-900 p-1 shadow-xl md:hidden">
        {(['list', 'map'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`rounded-full px-5 py-2 text-sm font-semibold capitalize transition ${
              view === v ? 'bg-white text-slate-900' : 'text-white/80'
            }`}
          >
            {v === 'list' ? `List (${items.length})` : 'Map'}
          </button>
        ))}
      </nav>

      {adding && (
        <AddListingModal
          initialPin={pin}
          onClose={() => setAdding(false)}
          onSave={(l) => {
            update({ custom: [...state.custom, l] });
            setAdding(false);
            setSelectedId(l.id);
            flash('Listing added');
          }}
        />
      )}

      {toast && (
        <div className="fixed left-1/2 top-4 z-[4000] -translate-x-1/2 animate-fade-in rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
