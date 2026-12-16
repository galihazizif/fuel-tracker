import { useMemo, useState } from 'react';
import { Fuel, ScanLine } from 'lucide-react';
import FormField from './FormField.jsx';
import Modal from './Modal.jsx';
import OdometerScanner from './OdometerScanner.jsx';
import { buttonPrimary, buttonSecondary, inputClasses } from './ui.js';
import {
  fromDisplayDistance,
  fromDisplayVolume,
  getUnitSystem,
  toDisplayDistance,
  consumptionForSegment,
} from '../lib/units.js';
import {
  formatCurrency,
  formatNumber,
  sanitizeDecimalInput,
  todayISO,
} from '../lib/format.js';

export default function RefuelDialog({
  vehicle,
  lastOdoKm,
  settings,
  onCancel,
  onSubmit,
}) {
  const system = getUnitSystem(settings.unitSystem);
  const [date, setDate] = useState(todayISO());
  const [odometer, setOdometer] = useState('');
  const [volume, setVolume] = useState('');
  const [cost, setCost] = useState('');
  const [isFullTank, setIsFullTank] = useState(true);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [touched, setTouched] = useState({ date: false, odometer: false, volume: false, cost: false });

  const lastOdoDisplay = toDisplayDistance(lastOdoKm, system.id);
  const odometerValue = odometer === '' ? Number.NaN : Number(odometer);
  const volumeValue = volume === '' ? Number.NaN : Number(volume);
  const costValue = cost === '' ? Number.NaN : Number(cost);

  const errors = useMemo(() => {
    const next = {};

    if (!date) next.date = 'Pick the refuel date.';
    else if (date > todayISO()) next.date = 'Date cannot be in the future.';

    if (odometer === '' || Number.isNaN(odometerValue)) {
      next.odometer = 'Enter the odometer reading.';
    } else if (odometerValue <= lastOdoDisplay) {
      next.odometer = `Must be greater than the last reading (${formatNumber(lastOdoDisplay, 1)} ${system.distanceUnit}).`;
    }

    if (volume === '' || Number.isNaN(volumeValue) || volumeValue <= 0) {
      next.volume = `Enter fuel volume in ${system.volumeUnit}.`;
    }

    if (cost === '' || Number.isNaN(costValue) || costValue < 0) {
      next.cost = 'Enter the total cost (0 is allowed).';
    }

    return next;
  }, [date, odometer, odometerValue, volume, volumeValue, cost, costValue, lastOdoDisplay, system]);

  const isValid = Object.keys(errors).length === 0;

  const distanceDisplay = isValid ? odometerValue - lastOdoDisplay : null;
  const estimatedConsumption =
    isValid && distanceDisplay > 0
      ? consumptionForSegment(
          fromDisplayVolume(volumeValue, system.id),
          fromDisplayDistance(distanceDisplay, system.id),
          system.id,
        )
      : null;

  const handleSubmit = (event) => {
    event.preventDefault();
    setTouched({ date: true, odometer: true, volume: true, cost: true });
    if (!isValid) return;
    onSubmit({
      date,
      odoKm: fromDisplayDistance(odometerValue, system.id),
      liters: fromDisplayVolume(volumeValue, system.id),
      cost: costValue,
      isFullTank,
    });
  };

  const handleScanned = (value) => {
    setOdometer(sanitizeDecimalInput(value, 1));
    setTouched((prev) => ({ ...prev, odometer: true }));
    setScannerOpen(false);
  };

  if (scannerOpen) {
    return (
      <Modal
        title="Scan odometer"
        description="Point the camera at the odometer display."
        onClose={() => setScannerOpen(false)}
      >
        <OdometerScanner
          lastOdoDisplay={lastOdoDisplay}
          unit={system.distanceUnit}
          onCancel={() => setScannerOpen(false)}
          onDetected={handleScanned}
        />
      </Modal>
    );
  }

  return (
    <Modal
      title="Log refuel"
      description={`${vehicle.name} · last reading ${formatNumber(lastOdoDisplay, 1)} ${system.distanceUnit}`}
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField label="Date" htmlFor="log-date" error={touched.date ? errors.date : null}>
          <input
            id="log-date"
            type="date"
            max={todayISO()}
            className={inputClasses(Boolean(touched.date && errors.date))}
            value={date}
            onChange={(event) => setDate(event.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, date: true }))}
          />
        </FormField>

        <FormField
          label="Odometer"
          htmlFor="log-odometer"
          hint={`${system.distanceUnit} · decimals allowed`}
          error={touched.odometer ? errors.odometer : null}
        >
          <div className="flex gap-2">
            <input
              id="log-odometer"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              placeholder={`> ${formatNumber(lastOdoDisplay, 1)}`}
              className={`${inputClasses(Boolean(touched.odometer && errors.odometer))} min-w-0 flex-1`}
              value={odometer}
              onChange={(event) => setOdometer(sanitizeDecimalInput(event.target.value, 1))}
              onBlur={() => setTouched((prev) => ({ ...prev, odometer: true }))}
              aria-describedby="odometer-hint"
            />
            <button
              type="button"
              className={buttonSecondary}
              onClick={() => setScannerOpen(true)}
              aria-label="Scan odometer from a photo"
            >
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              Scan
            </button>
          </div>
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="Fuel volume"
            htmlFor="log-volume"
            hint={system.volumeUnit}
            error={touched.volume ? errors.volume : null}
          >
            <input
              id="log-volume"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              className={inputClasses(Boolean(touched.volume && errors.volume))}
              value={volume}
              onChange={(event) => setVolume(sanitizeDecimalInput(event.target.value, 2))}
              onBlur={() => setTouched((prev) => ({ ...prev, volume: true }))}
            />
          </FormField>

          <FormField
            label="Total cost"
            htmlFor="log-cost"
            hint={settings.currency}
            error={touched.cost ? errors.cost : null}
          >
            <input
              id="log-cost"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              className={inputClasses(Boolean(touched.cost && errors.cost))}
              value={cost}
              onChange={(event) => setCost(sanitizeDecimalInput(event.target.value, 2))}
              onBlur={() => setTouched((prev) => ({ ...prev, cost: true }))}
            />
          </FormField>
        </div>

        {estimatedConsumption ? (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm ring-1 ring-emerald-100">
            <span className="flex items-center gap-2 text-emerald-800">
              <Fuel className="h-4 w-4" aria-hidden="true" />
              This fill
            </span>
            <span className="text-right">
              <span className="block font-semibold text-emerald-900">
                {formatNumber(estimatedConsumption, 2)} {system.consumptionUnit}
              </span>
              <span className="text-xs text-emerald-700">
                over {formatNumber(distanceDisplay, 1)} {system.distanceUnit}
                {costValue > 0 ? ` · ${formatCurrency(costValue, settings.currency)}` : ''}
              </span>
            </span>
          </div>
        ) : null}

        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={isFullTank}
            onChange={(event) => setIsFullTank(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-emerald-600"
          />
          <span>
            Tank filled completely
            <span className="block text-xs text-slate-400">
              Full tanks give the most accurate consumption figures.
            </span>
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onCancel} className={buttonSecondary}>
            Cancel
          </button>
          <button type="submit" className={buttonPrimary} disabled={!isValid}>
            Save refuel
          </button>
        </div>
      </form>
    </Modal>
  );
}
