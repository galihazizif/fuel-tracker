import { todayISO } from './format.js';
import { fromDisplayDistance, fromDisplayVolume } from './units.js';

const STORAGE_KEYS = {
  vehicles: 'fuel-tracker:v2:vehicles',
  logs: 'fuel-tracker:v2:logs',
  settings: 'fuel-tracker:v2:settings',
};

const LEGACY_KEYS = {
  vehicles: 'fuelio_vehicles',
  logs: 'fuelio_logs',
};

export const DEFAULT_SETTINGS = { unitSystem: 'metric', currency: 'IDR' };

function readJSON(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode, quota). Tracking still works in memory.
  }
}

function normalizeSettings(raw) {
  const unitSystem = raw?.unitSystem === 'imperial' ? 'imperial' : 'metric';
  const currency =
    typeof raw?.currency === 'string' && raw.currency.length === 3
      ? raw.currency
      : DEFAULT_SETTINGS.currency;
  return { unitSystem, currency };
}

function migrateLegacyData() {
  const legacyVehicles = readJSON(LEGACY_KEYS.vehicles);
  const legacyLogs = readJSON(LEGACY_KEYS.logs);

  if (!Array.isArray(legacyVehicles) || legacyVehicles.length === 0) {
    return { vehicles: [], logs: [], settings: DEFAULT_SETTINGS };
  }

  const systemByVehicle = new Map();
  const vehicles = legacyVehicles.map((vehicle) => {
    const system = vehicle.unit === 'imperial' ? 'imperial' : 'metric';
    systemByVehicle.set(String(vehicle.id), system);
    return {
      id: String(vehicle.id),
      name: String(vehicle.name ?? 'Vehicle'),
      initialOdoKm: fromDisplayDistance(Number(vehicle.initialOdo) || 0, system),
      createdAt: new Date().toISOString(),
    };
  });

  const logs = (Array.isArray(legacyLogs) ? legacyLogs : [])
    .filter((log) => log && systemByVehicle.has(String(log.vehicleId)))
    .map((log) => {
      const system = systemByVehicle.get(String(log.vehicleId));
      return {
        id: String(log.id),
        vehicleId: String(log.vehicleId),
        date: typeof log.date === 'string' ? log.date : todayISO(),
        odoKm: fromDisplayDistance(Number(log.odo) || 0, system),
        liters: fromDisplayVolume(Number(log.volume) || 0, system),
        cost: Number(log.cost) || 0,
        isFullTank: log.isFullTank !== false,
      };
    });

  return {
    vehicles,
    logs,
    settings: {
      ...DEFAULT_SETTINGS,
      unitSystem: legacyVehicles[0].unit === 'imperial' ? 'imperial' : 'metric',
    },
  };
}

export function loadData() {
  const storedVehicles = readJSON(STORAGE_KEYS.vehicles);
  if (Array.isArray(storedVehicles)) {
    const storedLogs = readJSON(STORAGE_KEYS.logs);
    return {
      vehicles: storedVehicles,
      logs: Array.isArray(storedLogs) ? storedLogs : [],
      settings: normalizeSettings(readJSON(STORAGE_KEYS.settings)),
    };
  }
  return migrateLegacyData();
}

export function saveVehicles(vehicles) {
  writeJSON(STORAGE_KEYS.vehicles, vehicles);
}

export function saveLogs(logs) {
  writeJSON(STORAGE_KEYS.logs, logs);
}

export function saveSettings(settings) {
  writeJSON(STORAGE_KEYS.settings, settings);
}
