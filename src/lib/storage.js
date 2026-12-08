import { todayISO } from './format.js';
import { fromDisplayDistance, fromDisplayVolume } from './units.js';

const DATA_KEY = 'fuel-tracker:v3:data';
const OWNER_KEY = 'fuel-tracker:v3:owner';
const V2_KEYS = {
  vehicles: 'fuel-tracker:v2:vehicles',
  logs: 'fuel-tracker:v2:logs',
  settings: 'fuel-tracker:v2:settings',
};
const LEGACY_KEYS = { vehicles: 'fuelio_vehicles', logs: 'fuelio_logs' };

export const EPOCH = '1970-01-01T00:00:00.000Z';
export const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const DEFAULT_SETTINGS = { unitSystem: 'metric', currency: 'IDR', updatedAt: EPOCH };
export const EMPTY_DATA = { vehicles: [], logs: [], settings: DEFAULT_SETTINGS };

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

function asNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asTimestamp(value, fallback = EPOCH) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

function normalizeVehicle(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  return {
    id: String(raw.id),
    name: String(raw.name ?? 'Vehicle').slice(0, 80),
    initialOdoKm: Math.max(asNumber(raw.initialOdoKm), 0),
    createdAt: asTimestamp(raw.createdAt),
    updatedAt: asTimestamp(raw.updatedAt, asTimestamp(raw.createdAt)),
    deleted: raw.deleted === true,
  };
}

function normalizeLog(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id || !raw.vehicleId) return null;
  const odoKm = asNumber(raw.odoKm, Number.NaN);
  const liters = asNumber(raw.liters, Number.NaN);
  const cost = asNumber(raw.cost, Number.NaN);
  if (Number.isNaN(odoKm) || Number.isNaN(liters) || Number.isNaN(cost)) return null;
  return {
    id: String(raw.id),
    vehicleId: String(raw.vehicleId),
    date: typeof raw.date === 'string' ? raw.date.slice(0, 10) : todayISO(),
    odoKm,
    liters,
    cost,
    isFullTank: raw.isFullTank !== false,
    updatedAt: asTimestamp(raw.updatedAt, asTimestamp(raw.createdAt)),
    deleted: raw.deleted === true,
  };
}

export function normalizeSettings(raw) {
  return {
    unitSystem: raw?.unitSystem === 'imperial' ? 'imperial' : 'metric',
    currency:
      typeof raw?.currency === 'string' && /^[A-Z]{3}$/.test(raw.currency)
        ? raw.currency
        : DEFAULT_SETTINGS.currency,
    updatedAt: asTimestamp(raw?.updatedAt),
  };
}

export function normalizeData(raw) {
  if (!raw || typeof raw !== 'object') return EMPTY_DATA;
  return {
    vehicles: (Array.isArray(raw.vehicles) ? raw.vehicles : []).map(normalizeVehicle).filter(Boolean),
    logs: (Array.isArray(raw.logs) ? raw.logs : []).map(normalizeLog).filter(Boolean),
    settings: raw.settings ? normalizeSettings(raw.settings) : DEFAULT_SETTINGS,
  };
}

function purgeTombstones(records) {
  const cutoff = Date.now() - TOMBSTONE_TTL_MS;
  return records.filter((record) => !record.deleted || Date.parse(record.updatedAt) > cutoff);
}

function migrateFromV2() {
  const vehicles = readJSON(V2_KEYS.vehicles);
  if (!Array.isArray(vehicles)) return null;

  const logs = readJSON(V2_KEYS.logs);
  const settings = readJSON(V2_KEYS.settings);
  const now = new Date().toISOString();

  return normalizeData({
    vehicles: vehicles.map((vehicle) => ({ ...vehicle, updatedAt: vehicle.updatedAt ?? now })),
    logs: (Array.isArray(logs) ? logs : []).map((log) => ({ ...log, updatedAt: log.updatedAt ?? now })),
    settings: { ...(settings ?? {}), updatedAt: now },
  });
}

function migrateFromLegacy() {
  const legacyVehicles = readJSON(LEGACY_KEYS.vehicles);
  if (!Array.isArray(legacyVehicles) || legacyVehicles.length === 0) return null;

  const legacyLogs = readJSON(LEGACY_KEYS.logs);
  const now = new Date().toISOString();
  const systemByVehicle = new Map();

  const vehicles = legacyVehicles.map((vehicle) => {
    const system = vehicle.unit === 'imperial' ? 'imperial' : 'metric';
    systemByVehicle.set(String(vehicle.id), system);
    return {
      id: String(vehicle.id),
      name: String(vehicle.name ?? 'Vehicle'),
      initialOdoKm: fromDisplayDistance(asNumber(vehicle.initialOdo), system),
      createdAt: now,
      updatedAt: now,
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
        odoKm: fromDisplayDistance(asNumber(log.odo), system),
        liters: fromDisplayVolume(asNumber(log.volume), system),
        cost: asNumber(log.cost),
        isFullTank: log.isFullTank !== false,
        updatedAt: now,
      };
    });

  return normalizeData({
    vehicles,
    logs,
    settings: {
      unitSystem: legacyVehicles[0].unit === 'imperial' ? 'imperial' : 'metric',
      updatedAt: now,
    },
  });
}

export function loadData() {
  const stored = readJSON(DATA_KEY);
  if (stored) {
    const data = normalizeData(stored);
    return {
      ...data,
      vehicles: purgeTombstones(data.vehicles),
      logs: purgeTombstones(data.logs),
    };
  }
  return migrateFromV2() ?? migrateFromLegacy() ?? EMPTY_DATA;
}

export function saveData(data) {
  writeJSON(DATA_KEY, data);
}

export function clearData() {
  try {
    localStorage.removeItem(DATA_KEY);
    localStorage.removeItem(OWNER_KEY);
  } catch {
    // ignore
  }
}

/** The account the cached data belongs to, so one account's cache never leaks into another. */
export function loadOwner() {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

export function saveOwner(ownerId) {
  try {
    if (ownerId) localStorage.setItem(OWNER_KEY, ownerId);
    else localStorage.removeItem(OWNER_KEY);
  } catch {
    // ignore
  }
}

export function createId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function nowISO() {
  return new Date().toISOString();
}
