import { OFFICE_GF, OFFICE_ME } from '../config';
import { commuteTone } from '../lib/heat';
import type { Commute, Office, Route } from '../types';
import { LineBadge } from './ui';

function RouteRow({ who, office, route }: { who: string; office: Office; route: Route }) {
  const st = route.station;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {who} · {office.daysPerWeek}×/wk
          </div>
          <div className="text-sm font-semibold text-slate-800">{office.address}</div>
        </div>
        <span className={`rounded-lg px-2 py-1 text-lg font-extrabold ${commuteTone(route.minutes)}`}>{route.minutes}m</span>
      </div>

      <ol className="mt-2 space-y-1 text-[13px] text-slate-700">
        {route.mode === 'walk' || !st ? (
          <li>🚶 Walk the whole way · {route.walkMin} min</li>
        ) : (
          <>
            <li>
              🚶 Walk {route.walkMin} min to <b>{st.name}</b>
            </li>
            {route.lines.length > 0 ? (
              <li className="flex flex-wrap items-center gap-1.5">
                🚇 Take <LineBadge line={route.lines[0]} />
                {route.transfers > 0 && (
                  <span className="text-slate-500">
                    + {route.transfers} transfer{route.transfers > 1 ? 's' : ''}
                  </span>
                )}
                <span className="text-slate-500">· {route.transitMin} min incl. wait + exit walk</span>
              </li>
            ) : (
              <li>🚶 Keep walking to the office · {route.transitMin} min</li>
            )}
          </>
        )}
      </ol>
    </div>
  );
}

export default function RouteBreakdown({ c }: { c: Commute }) {
  return (
    <div className="space-y-2">
      <RouteRow who="Me" office={OFFICE_ME} route={c.me} />
      <RouteRow who="GF" office={OFFICE_GF} route={c.gf} />
      <div className="flex items-center justify-between rounded-lg bg-slate-900 px-3 py-2 text-white">
        <span className="text-xs font-medium text-slate-300">Average (50/50)</span>
        <span className="font-bold">{c.combinedMin} min</span>
        <span className="text-xs font-medium text-slate-300">Both of us, round trips</span>
        <span className="font-bold">{c.weeklyHours} h/wk</span>
      </div>
    </div>
  );
}
