import { useState, type ReactNode } from 'react';
import { NEIGHBORHOODS } from '../config';
import type { Listing, Neighborhood } from '../types';

type Props = {
  initialPin: { lat: number; lng: number } | null;
  onSave: (l: Listing) => void;
  onClose: () => void;
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

export default function AddListingModal({ initialPin, onSave, onClose }: Props) {
  const [f, setF] = useState({
    name: '',
    address: '',
    neighborhood: 'Greenpoint' as Neighborhood,
    coords: initialPin ? `${initialPin.lat.toFixed(5)}, ${initialPin.lng.toFixed(5)}` : '',
    priceMin: '',
    priceMax: '',
    streetEasyUrl: '',
    photos: '',
    highlights: '',
  });
  const [copied, setCopied] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const m = f.coords.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  const lat = m ? parseFloat(m[1]) : NaN;
  const lng = m ? parseFloat(m[2]) : NaN;
  const coordsOk = lat > 40.4 && lat < 41 && lng > -74.3 && lng < -73.6;
  const pMin = parseInt(f.priceMin.replace(/\D/g, ''), 10);
  const pMax = parseInt(f.priceMax.replace(/\D/g, ''), 10) || pMin;
  const photoUrls = f.photos
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//.test(s));
  const valid = f.name.trim() && coordsOk && pMin > 0 && photoUrls.length > 0;

  const build = (): Listing => {
    const id = `${slug(f.name)}-${Date.now().toString(36).slice(-4)}`;
    return {
      id,
      name: f.name.trim(),
      address: f.address.trim(),
      neighborhood: f.neighborhood,
      lat,
      lng,
      priceMin: pMin,
      priceMax: Math.max(pMin, pMax),
      beds: 1,
      baths: 1,
      streetEasyUrl: f.streetEasyUrl.trim(),
      highlights: f.highlights
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
      photos: photoUrls,
      status: 'available',
      asOf: new Date().toISOString().slice(0, 10),
    };
  };

  // For listings.json, photos go in photoSources so `npm run photos` downloads them locally.
  const copyJson = async () => {
    const { photos, ...rest } = build();
    await navigator.clipboard.writeText(JSON.stringify({ ...rest, photoSources: photos, photos: [] }, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const input =
    'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200';

  return (
    <div className="fixed inset-0 z-[2500] flex items-end justify-center bg-black/40 p-0 md:items-center md:p-4" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-lg animate-slide-up overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Add a StreetEasy listing</h2>
          <button onClick={onClose} className="text-xl text-slate-400 hover:text-slate-700" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <Field label="Building / unit name *">
            <input className={input} value={f.name} onChange={set('name')} placeholder="e.g. The Huron #12C" />
          </Field>
          <Field label="Address">
            <input className={input} value={f.address} onChange={set('address')} placeholder="29 Huron St, Brooklyn" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Area">
              <select className={input} value={f.neighborhood} onChange={set('neighborhood')}>
                {NEIGHBORHOODS.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </Field>
            <Field label="Lat, lng *" hint={!f.coords || coordsOk ? 'Tip: drop a pin on the map first' : 'Needs NYC coordinates'}>
              <input className={input} value={f.coords} onChange={set('coords')} placeholder="40.7290, -73.9540" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price min *">
              <input className={input} inputMode="numeric" value={f.priceMin} onChange={set('priceMin')} placeholder="4500" />
            </Field>
            <Field label="Price max">
              <input className={input} inputMode="numeric" value={f.priceMax} onChange={set('priceMax')} placeholder="4800" />
            </Field>
          </div>
          <Field label="StreetEasy URL">
            <input className={input} value={f.streetEasyUrl} onChange={set('streetEasyUrl')} placeholder="https://streeteasy.com/building/…" />
          </Field>
          <Field
            label="Photo URLs * (one per line)"
            hint="On StreetEasy, right-click a photo → Copy image address."
          >
            <textarea className={input} rows={3} value={f.photos} onChange={set('photos')} placeholder="https://photos.zillowstatic.com/fp/…-full.webp" />
          </Field>
          <Field label="Highlights (comma separated)">
            <input className={input} value={f.highlights} onChange={set('highlights')} placeholder="Doorman, W/D in unit, 1 month free" />
          </Field>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            disabled={!valid}
            onClick={() => onSave(build())}
            className="flex-1 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition enabled:hover:bg-slate-700 disabled:opacity-40"
          >
            Save to our board
          </button>
          <button
            disabled={!valid}
            onClick={copyJson}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition enabled:hover:bg-slate-100 disabled:opacity-40"
          >
            {copied ? 'Copied ✓' : 'Copy JSON for listings.json'}
          </button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Saved listings live in this browser and travel inside the share link. To make one permanent with local photos,
          paste the JSON into <code>src/data/listings.json</code> and run <code>npm run setup</code>.
        </p>
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}
