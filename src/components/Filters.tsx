import { AREA_COLORS, NEIGHBORHOODS } from '../config';
import type { AppState, HeatMode, Neighborhood } from '../types';

type Props = {
  state: AppState;
  update: (patch: Partial<AppState>) => void;
  sort: SortKey;
  setSort: (s: SortKey) => void;
};

export type SortKey = 'combined' | 'price' | 'me' | 'gf';

const MODE_LABEL: Record<HeatMode, string> = { combined: '50/50 avg', me: 'mine', gf: "GF's" };

const COMMUTE_FOR: { id: HeatMode; label: string }[] = [
  { id: 'combined', label: 'Both · 50/50' },
  { id: 'me', label: 'Me → Flatbush' },
  { id: 'gf', label: 'GF → Grand Central' },
];

export default function Filters({ state, update, sort, setSort }: Props) {
  const toggleArea = (a: Neighborhood) => {
    const has = state.areas.includes(a);
    update({ areas: has ? state.areas.filter((x) => x !== a) : [...state.areas, a] });
  };

  const setMode = (m: HeatMode) => {
    update({ heatMode: m });
    if (sort !== 'price') setSort(m);
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Commute for</label>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          {COMMUTE_FOR.map((o) => (
            <button
              key={o.id}
              onClick={() => setMode(o.id)}
              className={`rounded-lg px-1.5 py-1.5 text-[11px] font-semibold leading-tight transition ${
                state.heatMode === o.id ? 'bg-white text-slate-900 shadow' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Max budget</label>
          <span className="text-sm font-bold text-slate-900">${state.maxBudget.toLocaleString()}</span>
        </div>
        <input
          type="range"
          min={3500}
          max={6500}
          step={50}
          value={state.maxBudget}
          onChange={(e) => update({ maxBudget: +e.target.value })}
          className="w-full"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Max commute <span className="normal-case text-slate-400">({MODE_LABEL[state.heatMode]})</span>
          </label>
          <span className="text-sm font-bold text-slate-900">{state.maxCommute} min</span>
        </div>
        <input
          type="range"
          min={10}
          max={70}
          step={1}
          value={state.maxCommute}
          onChange={(e) => update({ maxCommute: +e.target.value })}
          className="w-full"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Areas</label>
          <button
            className="text-xs font-medium text-blue-600 hover:underline"
            onClick={() => update({ areas: state.areas.length === NEIGHBORHOODS.length ? [] : [...NEIGHBORHOODS] })}
          >
            {state.areas.length === NEIGHBORHOODS.length ? 'Clear' : 'All'}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {NEIGHBORHOODS.map((a) => {
            const on = state.areas.includes(a);
            return (
              <button
                key={a}
                onClick={() => toggleArea(a)}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: AREA_COLORS[a] }} />
                {a}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
          <span
            className={`relative h-5 w-9 rounded-full transition ${state.shortlistOnly ? 'bg-rose-500' : 'bg-slate-300'}`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                state.shortlistOnly ? 'left-[18px]' : 'left-0.5'
              }`}
            />
          </span>
          <input
            type="checkbox"
            className="sr-only"
            checked={state.shortlistOnly}
            onChange={(e) => update({ shortlistOnly: e.target.checked })}
          />
          Shortlist only
        </label>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
        >
          <option value="combined">Sort: 50/50 commute</option>
          <option value="me">Sort: my commute</option>
          <option value="gf">Sort: GF commute</option>
          <option value="price">Sort: price</option>
        </select>
      </div>
    </div>
  );
}
