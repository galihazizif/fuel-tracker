import { ArrowRight, Car, Gauge, Trash2 } from 'lucide-react';
import { formatDate, formatNumber } from '../lib/format.js';
import { iconButton } from './ui.js';

export default function VehicleCard({ vehicle, stats, onOpen, onDelete }) {
  const hasConsumption = stats.avgConsumption !== null;

  return (
    <div className="group relative flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-emerald-200">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-500 transition group-hover:bg-emerald-100 group-hover:text-emerald-600">
            <Car className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-semibold leading-tight text-slate-900">{vehicle.name}</h3>
            <p className="text-xs text-slate-400">
              {stats.refuelCount} refuel{stats.refuelCount === 1 ? '' : 's'}
              {stats.lastRefuelDate ? ` · last ${formatDate(stats.lastRefuelDate)}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          className={iconButton}
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
          aria-label={`Delete ${vehicle.name}`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-dashed border-slate-100 pt-4 text-sm">
        <div>
          <p className="flex items-center gap-1 text-xs text-slate-400">
            <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
            Consumption
          </p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {hasConsumption ? (
              <>
                {formatNumber(stats.avgConsumption, 2)}{' '}
                <span className="text-xs font-medium text-slate-400">
                  {stats.consumptionUnit}
                </span>
              </>
            ) : (
              <span className="text-slate-300">—</span>
            )}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Tracked distance</p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {formatNumber(stats.trackedDistance, 1)}{' '}
            <span className="text-xs font-medium text-slate-400">{stats.distanceUnit}</span>
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="mt-4 inline-flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition group-hover:bg-emerald-600 group-hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        Open dashboard
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
