import { useState } from 'react';
import { Car } from 'lucide-react';
import FormField from './FormField.jsx';
import Modal from './Modal.jsx';
import { buttonPrimary, buttonSecondary, inputClasses } from './ui.js';
import { getUnitSystem, fromDisplayDistance } from '../lib/units.js';
import { sanitizeIntegerInput } from '../lib/format.js';

export default function VehicleDialog({ unitSystem, onCancel, onSubmit }) {
  const system = getUnitSystem(unitSystem);
  const [name, setName] = useState('');
  const [odometer, setOdometer] = useState('');
  const [touched, setTouched] = useState({ name: false, odometer: false });

  const trimmedName = name.trim();
  const odometerValue = odometer === '' ? Number.NaN : Number(odometer);

  const errors = {
    name: trimmedName.length === 0 ? 'Vehicle name is required.' : null,
    odometer:
      odometer === '' || Number.isNaN(odometerValue)
        ? 'Enter the current odometer reading.'
        : odometerValue < 0
          ? 'Odometer cannot be negative.'
          : null,
  };
  const isValid = !errors.name && !errors.odometer;

  const handleSubmit = (event) => {
    event.preventDefault();
    setTouched({ name: true, odometer: true });
    if (!isValid) return;
    onSubmit({
      name: trimmedName,
      initialOdoKm: fromDisplayDistance(odometerValue, system.id),
    });
  };

  return (
    <Modal
      title="Add vehicle"
      description="Set the current odometer so consumption starts from an accurate baseline."
      onClose={onCancel}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField
          label="Vehicle name"
          htmlFor="vehicle-name"
          error={touched.name ? errors.name : null}
        >
          <input
            id="vehicle-name"
            type="text"
            autoFocus
            maxLength={60}
            placeholder="e.g. Toyota Avanza"
            className={inputClasses(Boolean(touched.name && errors.name))}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
          />
        </FormField>

        <FormField
          label="Current odometer"
          htmlFor="vehicle-odometer"
          hint={system.distanceUnit}
          error={touched.odometer ? errors.odometer : null}
        >
          <input
            id="vehicle-odometer"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            className={inputClasses(Boolean(touched.odometer && errors.odometer))}
            value={odometer}
            onChange={(event) => setOdometer(sanitizeIntegerInput(event.target.value))}
            onBlur={() => setTouched((prev) => ({ ...prev, odometer: true }))}
          />
        </FormField>

        <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
          <Car className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <p>
            Distances and consumption are always shown in {system.label.toLowerCase()} units (
            {system.compactLabel}). You can switch systems anytime — stored data stays exact.
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onCancel} className={buttonSecondary}>
            Cancel
          </button>
          <button type="submit" className={buttonPrimary}>
            Save vehicle
          </button>
        </div>
      </form>
    </Modal>
  );
}
