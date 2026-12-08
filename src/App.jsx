import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Fuel, Plus, TriangleAlert } from 'lucide-react';
import Modal from './components/Modal.jsx';
import RefuelDialog from './components/RefuelDialog.jsx';
import RefuelTable from './components/RefuelTable.jsx';
import SettingsBar from './components/SettingsBar.jsx';
import StatsGrid from './components/StatsGrid.jsx';
import VehicleCard from './components/VehicleCard.jsx';
import VehicleDialog from './components/VehicleDialog.jsx';
import { buttonDanger, buttonPrimary, buttonSecondary } from './components/ui.js';
import { formatDate, formatNumber } from './lib/format.js';
import { computeVehicleStats } from './lib/stats.js';
import { loadData, saveLogs, saveSettings, saveVehicles } from './lib/storage.js';
import { getUnitSystem, toDisplayDistance } from './lib/units.js';

const initialData = loadData();
const createId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export default function App() {
  const [vehicles, setVehicles] = useState(initialData.vehicles);
  const [logs, setLogs] = useState(initialData.logs);
  const [settings, setSettings] = useState(initialData.settings);
  const [activeVehicleId, setActiveVehicleId] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => saveVehicles(vehicles), [vehicles]);
  useEffect(() => saveLogs(logs), [logs]);
  useEffect(() => saveSettings(settings), [settings]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeVehicle = vehicles.find((vehicle) => vehicle.id === activeVehicleId) ?? null;

  const statsByVehicle = useMemo(() => {
    const map = new Map();
    for (const vehicle of vehicles) {
      const vehicleLogs = logs.filter((log) => log.vehicleId === vehicle.id);
      const stats = computeVehicleStats(vehicleLogs, settings.unitSystem, vehicle.initialOdoKm);
      map.set(vehicle.id, {
        ...stats,
        trackedDistance: toDisplayDistance(stats.trackedDistanceKm, settings.unitSystem),
        distanceUnit: getUnitSystem(settings.unitSystem).distanceUnit,
        consumptionUnit: getUnitSystem(settings.unitSystem).consumptionUnit,
      });
    }
    return map;
  }, [vehicles, logs, settings.unitSystem]);

  const activeStats = activeVehicle ? statsByVehicle.get(activeVehicle.id) : null;
  const activeLogs = useMemo(
    () => (activeVehicle ? logs.filter((log) => log.vehicleId === activeVehicle.id) : []),
    [logs, activeVehicle],
  );

  const updateSettings = (patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setToast({ message: 'Display settings updated' });
  };

  const addVehicle = ({ name, initialOdoKm }) => {
    const vehicle = { id: createId(), name, initialOdoKm, createdAt: new Date().toISOString() };
    setVehicles((prev) => [...prev, vehicle]);
    setDialog(null);
    setToast({ message: `${name} added` });
    setActiveVehicleId(vehicle.id);
  };

  const addLog = (entry) => {
    if (!activeVehicle) return;
    setLogs((prev) => [...prev, { id: createId(), vehicleId: activeVehicle.id, ...entry }]);
    setDialog(null);
    setToast({ message: 'Refuel logged' });
  };

  const deleteLog = (id) => {
    setLogs((prev) => prev.filter((log) => log.id !== id));
    setToast({ message: 'Refuel removed' });
  };

  const deleteVehicle = (vehicle) => {
    setVehicles((prev) => prev.filter((item) => item.id !== vehicle.id));
    setLogs((prev) => prev.filter((log) => log.vehicleId !== vehicle.id));
    if (activeVehicleId === vehicle.id) setActiveVehicleId(null);
    setDialog(null);
    setToast({ message: `${vehicle.name} deleted` });
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-slate-50/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-600/30">
              <Fuel className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-base font-semibold leading-tight text-slate-900">FuelTrack</h1>
              <p className="text-xs text-slate-500">Refuel &amp; consumption tracker</p>
            </div>
          </div>
          <SettingsBar settings={settings} onChange={updateSettings} />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 md:px-6 md:py-8">
        {!activeVehicle ? (
          <>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Your vehicles</h2>
                <p className="text-sm text-slate-500">
                  {vehicles.length === 0
                    ? 'Add a vehicle to begin tracking.'
                    : `${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'} tracked locally in this browser.`}
                </p>
              </div>
              <button type="button" className={buttonPrimary} onClick={() => setDialog({ type: 'vehicle' })}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add vehicle
              </button>
            </div>

            {vehicles.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                  <Fuel className="h-8 w-8" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-800">No vehicles yet</h3>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Start by adding your vehicle and its current odometer. Then log each refuel to get
                  automatic consumption and cost insights.
                </p>
                <button
                  type="button"
                  className={`${buttonPrimary} mt-5`}
                  onClick={() => setDialog({ type: 'vehicle' })}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add your first vehicle
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {vehicles.map((vehicle) => (
                  <VehicleCard
                    key={vehicle.id}
                    vehicle={vehicle}
                    stats={statsByVehicle.get(vehicle.id)}
                    onOpen={() => setActiveVehicleId(vehicle.id)}
                    onDelete={() => setDialog({ type: 'delete-vehicle', vehicle })}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setActiveVehicleId(null)}
              className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              All vehicles
            </button>

            <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                    {activeVehicle.name}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {activeStats.refuelCount === 0
                      ? 'No refuels logged yet'
                      : `Last refuel ${formatDate(activeStats.lastRefuelDate)} · odometer ${formatNumber(
                          toDisplayDistance(activeStats.lastOdoKm, settings.unitSystem),
                          1,
                        )} ${getUnitSystem(settings.unitSystem).distanceUnit}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className={buttonDanger}
                    onClick={() => setDialog({ type: 'delete-vehicle', vehicle: activeVehicle })}
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    className={buttonPrimary}
                    onClick={() => setDialog({ type: 'refuel' })}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Log refuel
                  </button>
                </div>
              </div>

              <div className="mt-5">
                <StatsGrid stats={activeStats} settings={settings} />
              </div>

              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Refuel history</h3>
                  <span className="text-xs text-slate-400">
                    {activeStats.segments.length > 0
                      ? `${activeStats.segments.length} consumption reading${
                          activeStats.segments.length === 1 ? '' : 's'
                        }`
                      : 'Add two fills to compare'}
                  </span>
                </div>
                <RefuelTable
                  logs={activeLogs}
                  stats={activeStats}
                  settings={settings}
                  onDelete={deleteLog}
                />
              </div>
            </div>
          </>
        )}
      </main>

      {dialog?.type === 'vehicle' ? (
        <VehicleDialog
          unitSystem={settings.unitSystem}
          onCancel={() => setDialog(null)}
          onSubmit={addVehicle}
        />
      ) : null}

      {dialog?.type === 'refuel' && activeVehicle ? (
        <RefuelDialog
          vehicle={activeVehicle}
          lastOdoKm={activeStats.lastOdoKm}
          settings={settings}
          onCancel={() => setDialog(null)}
          onSubmit={addLog}
        />
      ) : null}

      {dialog?.type === 'delete-vehicle' ? (
        <Modal
          title={`Delete ${dialog.vehicle.name}?`}
          description="This also removes all refuel history for this vehicle."
          onClose={() => setDialog(null)}
        >
          <div className="flex items-start gap-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 ring-1 ring-rose-100">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>This action cannot be undone.</p>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className={buttonSecondary} onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={buttonDanger}
              onClick={() => deleteVehicle(dialog.vehicle)}
            >
              Delete vehicle
            </button>
          </div>
        </Modal>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="toast fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg"
        >
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}
