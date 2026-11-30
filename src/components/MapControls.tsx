import { useState } from 'react';
import { BASEMAPS, HEAT_STOPS } from '../config';
import { heatColor } from '../lib/heat';
import { G_LINE, OTHER_LINES } from '../lib/subwayLines';
import type { AppState, BaseMap, HeatMode } from '../types';
import { LineBadge } from './ui';

type Props = { state: AppState; update: (patch: Partial<AppState>) => void; defaultOpen?: boolean };

const MODES: { id: HeatMode; label: string }[] = [
  { id: 'combined', label: 'Both 50/50' },
  { id: 'me', label: 'Me → Flatbush' },
  { id: 'gf', label: 'GF → GCT' },
];

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`flex-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold transition ${
            value === o.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function MapControls({ state, update, defaultOpen = true }: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="pointer-events-auto w-[272px] rounded-xl border border-slate-200 bg-white/95 shadow-card backdrop-blur">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-600"
      >
        Map layers
        <span className="text-slate-400">{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-slate-100 px-3 pb-3 pt-2.5">
          <Segmented<BaseMap>
            value={state.baseMap}
            options={(Object.keys(BASEMAPS) as BaseMap[]).map((k) => ({ id: k, label: BASEMAPS[k].label }))}
            onChange={(v) => update({ baseMap: v })}
          />

          <div>
            <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700">
              Commute heatmap
              <input
                type="checkbox"
                checked={state.heatOn}
                onChange={(e) => update({ heatOn: e.target.checked })}
                className="h-4 w-4 accent-slate-900"
              />
            </label>
            <Segmented<HeatMode> value={state.heatMode} options={MODES} onChange={(v) => update({ heatMode: v })} />
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[11px] text-slate-500">Opacity</span>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={state.heatOpacity}
                onChange={(e) => update({ heatOpacity: +e.target.value })}
                className="flex-1"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-700">Subway lines</div>
            <div className="flex flex-wrap gap-1.5">
              <LineToggle on={state.showG} onClick={() => update({ showG: !state.showG })} label={G_LINE.label} />
              {OTHER_LINES.map((l) => (
                <LineToggle
                  key={l.id}
                  on={!!state.lineToggles[l.id]}
                  label={l.label}
                  onClick={() => update({ lineToggles: { ...state.lineToggles, [l.id]: !state.lineToggles[l.id] } })}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LineToggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-1.5 py-1 transition ${
        on ? 'border-slate-900 bg-slate-900/5' : 'border-slate-200 opacity-50 hover:opacity-100'
      }`}
      title={`Toggle ${label}`}
    >
      <LineBadge line={label} />
    </button>
  );
}

export function Legend({ mode }: { mode: HeatMode }) {
  const stops = HEAT_STOPS.map((s) => s.min);
  const label = mode === 'combined' ? 'Average commute (50/50)' : mode === 'me' ? 'My commute' : "GF's commute";
  return (
    <div className="pointer-events-auto rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-card backdrop-blur">
      <div className="mb-1 text-[11px] font-semibold text-slate-600">{label} · door to door</div>
      <div
        className="h-2.5 w-52 rounded-full"
        style={{
          background: `linear-gradient(to right, ${stops.map((m) => heatColor(m)).join(', ')})`,
        }}
      />
      <div className="mt-0.5 flex w-52 justify-between text-[10px] font-medium text-slate-500">
        <span>≤18m</span>
        <span>28</span>
        <span>38</span>
        <span>50m+</span>
      </div>
    </div>
  );
}
