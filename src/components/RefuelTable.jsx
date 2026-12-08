import { Inbox, Trash2 } from 'lucide-react';
import { formatCurrency, formatDate, formatNumber } from '../lib/format.js';
import { toDisplayDistance, toDisplayVolume } from '../lib/units.js';
import { iconButton } from './ui.js';

export default function RefuelTable({ logs, stats, settings, onDelete }) {
  const unitSystem = settings.unitSystem;
  const isImperial = unitSystem === 'imperial';
  const distanceUnit = isImperial ? 'mi' : 'km';
  const volumeUnit = isImperial ? 'gal' : 'L';
  const consumptionUnit = isImperial ? 'MPG' : 'L/100km';

  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-slate-300 ring-1 ring-slate-200">
          <Inbox className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="mt-3 text-sm font-semibold text-slate-700">No refuels yet</p>
        <p className="mt-1 max-w-xs text-xs text-slate-400">
          Log your first fill-up to start calculating consumption and cost per distance.
        </p>
      </div>
    );
  }

  const ordered = [...logs].sort((a, b) => b.odoKm - a.odoKm || b.date.localeCompare(a.date));

  return (
    <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200/70">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th scope="col" className="px-4 py-3 font-medium">Date</th>
              <th scope="col" className="px-4 py-3 font-medium">Odometer</th>
              <th scope="col" className="px-4 py-3 font-medium">Fuel</th>
              <th scope="col" className="px-4 py-3 font-medium">Cost</th>
              <th scope="col" className="px-4 py-3 font-medium">Consumption</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {ordered.map((log) => {
              const consumption = stats.byLogId[log.id] ?? null;
              return (
                <tr key={log.id} className="transition hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(log.date)}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                    {formatNumber(toDisplayDistance(log.odoKm, unitSystem), 1)}
                    <span className="ml-1 text-xs font-normal text-slate-400">{distanceUnit}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {formatNumber(toDisplayVolume(log.liters, unitSystem), 2)}
                    <span className="ml-1 text-xs text-slate-400">{volumeUnit}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {formatCurrency(log.cost, settings.currency)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {consumption === null ? (
                      <span className="text-xs text-slate-300">—</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100">
                        {formatNumber(consumption, 2)}
                        <span className="font-normal text-emerald-600/70">{consumptionUnit}</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      className={iconButton}
                      onClick={() => onDelete(log.id)}
                      aria-label={`Delete refuel on ${formatDate(log.date)}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-slate-100 bg-slate-50/60 px-4 py-2 text-center text-[11px] text-slate-400 sm:hidden">
        Swipe the table sideways to see all columns
      </p>
    </div>
  );
}
