import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Fuel, Plus, TriangleAlert } from 'lucide-react';
import AccountMenu from './components/AccountMenu.jsx';
import Modal from './components/Modal.jsx';
import RefuelDialog from './components/RefuelDialog.jsx';
import RefuelTable from './components/RefuelTable.jsx';
import SettingsBar from './components/SettingsBar.jsx';
import SignInScreen from './components/SignInScreen.jsx';
import StatsGrid from './components/StatsGrid.jsx';
import VehicleCard from './components/VehicleCard.jsx';
import VehicleDialog from './components/VehicleDialog.jsx';
import { buttonDanger, buttonPrimary, buttonSecondary } from './components/ui.js';
import { formatDate, formatNumber } from './lib/format.js';
import { computeVehicleStats } from './lib/stats.js';
import { createId, nowISO } from './lib/storage.js';
import { getUnitSystem, toDisplayDistance } from './lib/units.js';
import { useFuelTracker } from './lib/useFuelTracker.js';

export default function App() {
  const {
    data,
    setData,
    user,
    authStatus,
    syncStatus,
    syncError,
    lastSyncedAt,
    signIn,
    signOut,
    deleteAccount,
    retrySync,
  } = useFuelTracker();

  const [activeVehicleId, setActiveVehicleId] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState(null);
  const [authError, setAuthError] = useState(null);

  const vehicles = data.vehicles.filter((vehicle) => !vehicle.deleted);
  const settings = data.settings;

  const notify = useCallback((message) => {
    setToast({ message, id: `${Date.now()}-${Math.random()}` });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeVehicle = vehicles.find((vehicle) => vehicle.id === activeVehicleId) ?? null;

  const statsByVehicle = useMemo(() => {
    const map = new Map();
    for (const vehicle of vehicles) {
      const vehicleLogs = data.logs.filter(
        (log) => log.vehicleId === vehicle.id && !log.deleted,
      );
      const stats = computeVehicleStats(vehicleLogs, settings.unitSystem, vehicle.initialOdoKm);
      map.set(vehicle.id, {
        ...stats,
        trackedDistance: toDisplayDistance(stats.trackedDistanceKm, settings.unitSystem),
        distanceUnit: getUnitSystem(settings.unitSystem).distanceUnit,
        consumptionUnit: getUnitSystem(settings.unitSystem).consumptionUnit,
      });
    }
    return map;
  }, [vehicles, data.logs, settings.unitSystem]);

  const activeStats = activeVehicle ? statsByVehicle.get(activeVehicle.id) : null;
  const activeLogs = useMemo(
    () =>
      activeVehicle
        ? data.logs.filter((log) => log.vehicleId === activeVehicle.id && !log.deleted)
        : [],
    [data.logs, activeVehicle],
  );

  const updateSettings = (patch) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch, updatedAt: nowISO() },
    }));
    notify('Display settings updated');
  };

  const addVehicle = ({ name, initialOdoKm }) => {
    const timestamp = nowISO();
    const vehicle = {
      id: createId(),
      name,
      initialOdoKm,
      createdAt: timestamp,
      updatedAt: timestamp,
      deleted: false,
    };
    setData((prev) => ({ ...prev, vehicles: [...prev.vehicles, vehicle] }));
    setDialog(null);
    notify(`${name} added`);
    setActiveVehicleId(vehicle.id);
  };

  const addLog = (entry) => {
    if (!activeVehicle) return;
    const log = {
      id: createId(),
      vehicleId: activeVehicle.id,
      ...entry,
      updatedAt: nowISO(),
      deleted: false,
    };
    setData((prev) => ({ ...prev, logs: [...prev.logs, log] }));
    setDialog(null);
    notify('Refuel logged');
  };

  const deleteLog = (id) => {
    const timestamp = nowISO();
    setData((prev) => ({
      ...prev,
      logs: prev.logs.map((log) =>
        log.id === id ? { ...log, deleted: true, updatedAt: timestamp } : log,
      ),
    }));
    setDialog(null);
    notify('Refuel removed');
  };

  const requestDeleteLog = (id) => {
    const log = data.logs.find((item) => item.id === id && !item.deleted);
    if (log) setDialog({ type: 'delete-log', log });
  };

  const deleteVehicle = (vehicle) => {
    const timestamp = nowISO();
    setData((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((item) =>
        item.id === vehicle.id ? { ...item, deleted: true, updatedAt: timestamp } : item,
      ),
      logs: prev.logs.map((log) =>
        log.vehicleId === vehicle.id ? { ...log, deleted: true, updatedAt: timestamp } : log,
      ),
    }));
    if (activeVehicleId === vehicle.id) setActiveVehicleId(null);
    setDialog(null);
    notify(`${vehicle.name} deleted`);
  };

  const removeAccount = async () => {
    try {
      await deleteAccount();
      setDialog(null);
      setAuthError(null);
      notify('Account and all data deleted');
    } catch (error) {
      setDialog(null);
      setAuthError(error.message);
    }
  };

  if (authStatus === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="grid h-12 w-12 animate-pulse place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
          <Fuel className="h-6 w-6" aria-hidden="true" />
        </span>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInScreen
        error={authError ?? syncError}
        onSignIn={async (credential) => {
          setAuthError(null);
          try {
            await signIn(credential);
          } catch (error) {
            setAuthError(error.message);
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-slate-50/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-600/30">
                <Fuel className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-base font-semibold leading-tight text-slate-900">FuelTrack</h1>
                <p className="text-xs text-slate-500">Refuel &amp; consumption tracker</p>
              </div>
            </div>
            <div className="sm:hidden">
              <AccountMenu
                user={user}
                syncStatus={syncStatus}
                lastSyncedAt={lastSyncedAt}
                onSignOut={signOut}
                onRetrySync={retrySync}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SettingsBar settings={settings} onChange={updateSettings} />
            <div className="hidden sm:block">
              <AccountMenu
                user={user}
                syncStatus={syncStatus}
                lastSyncedAt={lastSyncedAt}
                onSignOut={signOut}
                onRetrySync={retrySync}
              />
            </div>
          </div>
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
                    : `${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'} synced to ${user.email}.`}
                </p>
              </div>
              <button
                type="button"
                className={buttonPrimary}
                onClick={() => setDialog({ type: 'vehicle' })}
              >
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
                  onDelete={requestDeleteLog}
                />
              </div>
            </div>
          </>
        )}

        <div className="mt-10 flex items-center justify-between gap-3 border-t border-slate-200/70 pt-4 text-xs text-slate-400">
          <p className="truncate">
            Signed in as <span className="font-medium text-slate-500">{user.email}</span>
          </p>
          <button
            type="button"
            className="shrink-0 font-medium text-slate-400 underline-offset-2 hover:text-rose-600 hover:underline"
            onClick={() => setDialog({ type: 'delete-account' })}
          >
            Delete account
          </button>
        </div>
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

      {dialog?.type === 'delete-log' ? (
        <Modal
          title={`Delete refuel on ${formatDate(dialog.log.date)}?`}
          description="This removes the refuel entry from your history on every device."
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
              onClick={() => deleteLog(dialog.log.id)}
            >
              Delete refuel
            </button>
          </div>
        </Modal>
      ) : null}

      {dialog?.type === 'delete-vehicle' ? (
        <Modal
          title={`Delete ${dialog.vehicle.name}?`}
          description="This also removes all refuel history for this vehicle, on every device."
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

      {dialog?.type === 'delete-account' ? (
        <Modal
          title="Delete your account?"
          description="Every vehicle and refuel log stored for this account is permanently removed from the server."
          onClose={() => setDialog(null)}
        >
          <div className="flex items-start gap-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 ring-1 ring-rose-100">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              This signs you out everywhere and cannot be undone. Data already saved in this browser
              is cleared too.
            </p>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className={buttonSecondary} onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="button" className={buttonDanger} onClick={removeAccount}>
              Delete everything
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
