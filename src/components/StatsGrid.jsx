import { ArrowLeftRight, Coins, Gauge, Route } from 'lucide-react';
import { formatCurrency, formatNumber } from '../lib/format.js';
import { distancePerVolume, toDisplayDistance, volumePer100Distance } from '../lib/units.js';

function StatCard({ icon: Icon, label, value, unit, caption, secondary, tone }) {
  return (
    <div className={`rounded-2xl p-4 ring-1 ${tone.card}`}>
      <div className="flex items-center gap-2">
        <span className={`grid h-7 w-7 place-items-center rounded-lg ${tone.icon}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      </div>
      <p className="mt-3 flex items-baseline gap-1">
        <span className="text-xl font-semibold tracking-tight text-slate-900">{value}</span>
        {unit ? <span className="text-xs font-medium text-slate-400">{unit}</span> : null}
      </p>
      {secondary ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <ArrowLeftRight className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
          {secondary}
        </p>
      ) : null}
      {caption ? <p className="mt-1 text-xs text-slate-400">{caption}</p> : null}
    </div>
  );
}

export default function StatsGrid({ stats, settings }) {
  const isImperial = settings.unitSystem === 'imperial';
  const consumptionUnit = isImperial ? 'MPG' : 'L/100km';
  const distanceUnit = isImperial ? 'mi' : 'km';
  const volumeUnit = isImperial ? 'gal' : 'L';

  const trackedDistance = toDisplayDistance(stats.trackedDistanceKm, settings.unitSystem);
  const costPerDistance = stats.costPerDistance;

  const kmPerLiter = distancePerVolume(
    stats.consumptionLiters,
    stats.consumptionDistanceKm,
    'metric',
  );
  const litersPer100 = volumePer100Distance(
    stats.consumptionLiters,
    stats.consumptionDistanceKm,
    'metric',
  );
  const secondaryConsumption =
    kmPerLiter === null
      ? null
      : isImperial
        ? `≈ ${formatNumber(litersPer100, 2)} L/100km`
        : `${formatNumber(kmPerLiter, 2)} km per 1 L`;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <StatCard
        icon={Gauge}
        label="Avg consumption"
        value={stats.avgConsumption === null ? '—' : formatNumber(stats.avgConsumption, 2)}
        unit={stats.avgConsumption === null ? null : consumptionUnit}
        secondary={secondaryConsumption}
        caption={
          stats.avgConsumption === null
            ? 'Needs two consecutive fills'
            : `Across ${stats.segments.length} fill${stats.segments.length === 1 ? '' : 's'}`
        }
        tone={{ card: 'bg-emerald-50/80 ring-emerald-100', icon: 'bg-emerald-100 text-emerald-600' }}
      />
      <StatCard
        icon={Route}
        label="Distance tracked"
        value={formatNumber(trackedDistance, 1)}
        unit={distanceUnit}
        caption={
          stats.refuelCount === 0
            ? 'No refuels logged yet'
            : `${stats.refuelCount} refuel${stats.refuelCount === 1 ? '' : 's'} recorded`
        }
        tone={{ card: 'bg-sky-50/80 ring-sky-100', icon: 'bg-sky-100 text-sky-600' }}
      />
      <StatCard
        icon={Coins}
        label="Total spent"
        value={formatCurrency(stats.totalCost, settings.currency)}
        unit={null}
        caption={
          costPerDistance === null
            ? `${formatNumber(stats.totalLiters, 1)} ${volumeUnit} purchased`
            : `${formatCurrency(costPerDistance, settings.currency)} / ${distanceUnit}`
        }
        tone={{ card: 'bg-amber-50/80 ring-amber-100', icon: 'bg-amber-100 text-amber-600' }}
      />
    </div>
  );
}
