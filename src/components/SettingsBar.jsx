import { Coins, Gauge } from 'lucide-react';
import { CURRENCIES } from '../lib/format.js';
import { UNIT_SYSTEMS } from '../lib/units.js';

const selectClasses =
  'appearance-none rounded-full border-0 bg-transparent py-1.5 pl-8 pr-7 text-sm font-semibold text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400';

export default function SettingsBar({ settings, onChange }) {
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
      <div
        className="flex items-center gap-1 rounded-full bg-slate-100 p-1 ring-1 ring-slate-200"
        role="group"
        aria-label="Measurement system"
      >
        <span className="grid h-7 w-7 place-items-center text-slate-400" aria-hidden="true">
          <Gauge className="h-4 w-4" />
        </span>
        {Object.values(UNIT_SYSTEMS).map((system) => {
          const isActive = settings.unitSystem === system.id;
          return (
            <button
              key={system.id}
              type="button"
              onClick={() => onChange({ unitSystem: system.id })}
              aria-pressed={isActive}
              title={`${system.label} · ${system.compactLabel}`}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                isActive
                  ? 'bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {system.label}
            </button>
          );
        })}
      </div>

      <div className="relative flex items-center rounded-full bg-slate-100 ring-1 ring-slate-200">
        <span
          className="pointer-events-none absolute left-2.5 flex items-center text-slate-400"
          aria-hidden="true"
        >
          <Coins className="h-4 w-4" />
        </span>
        <label htmlFor="currency-select" className="sr-only">
          Currency
        </label>
        <select
          id="currency-select"
          value={settings.currency}
          onChange={(event) => onChange({ currency: event.target.value })}
          className={selectClasses}
        >
          {CURRENCIES.map((currency) => (
            <option key={currency.code} value={currency.code}>
              {currency.code} · {currency.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-2.5 text-slate-400" aria-hidden="true">
          ▾
        </span>
      </div>
    </div>
  );
}
