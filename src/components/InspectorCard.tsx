import { useMemo } from 'react';
import { computeCommute } from '../lib/commute';
import RouteBreakdown from './RouteBreakdown';

type Props = {
  pin: { lat: number; lng: number };
  onClose: () => void;
  onAddHere: () => void;
};

export default function InspectorCard({ pin, onClose, onAddHere }: Props) {
  const c = useMemo(() => computeCommute(pin), [pin]);
  return (
    <div className="pointer-events-auto w-full max-w-[360px] animate-fade-in rounded-xl border border-slate-200 bg-slate-50/95 p-3 shadow-card backdrop-blur">
      <div className="mb-2 flex items-start justify-between">
        <div>
          <div className="text-sm font-bold text-slate-900">Dropped pin</div>
          <div className="font-mono text-[11px] text-slate-500">
            {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
          </div>
        </div>
        <div className="flex gap-1">
          <button
            onClick={onAddHere}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            + Listing here
          </button>
          <button onClick={onClose} className="rounded-md px-2 py-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700" aria-label="Close">
            ✕
          </button>
        </div>
      </div>
      <RouteBreakdown c={c} />
    </div>
  );
}
