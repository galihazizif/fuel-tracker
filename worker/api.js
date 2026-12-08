const MAX_VEHICLES = 200;
const MAX_LOGS = 5000;

function json(body, init = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // Per-user responses must never be served from the browser HTTP cache,
      // otherwise one account's data can reappear after switching accounts.
      'Cache-Control': 'no-store',
      Vary: 'Cookie',
      ...(init.headers ?? {}),
    },
  });
}

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeVehicle(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id ?? '').slice(0, 64);
  const name = String(raw.name ?? '').trim().slice(0, 80);
  if (!id || !name) return null;

  const initialOdoKm = toNumber(raw.initialOdoKm ?? 0);
  return {
    id,
    name,
    initialOdoKm: initialOdoKm === null ? 0 : Math.max(initialOdoKm, 0),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    deleted: raw.deleted === true ? 1 : 0,
  };
}

function normalizeLog(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id ?? '').slice(0, 64);
  const vehicleId = String(raw.vehicleId ?? '').slice(0, 64);
  if (!id || !vehicleId) return null;

  const odoKm = toNumber(raw.odoKm);
  const liters = toNumber(raw.liters);
  const cost = toNumber(raw.cost);
  const date = typeof raw.date === 'string' ? raw.date.slice(0, 10) : '';
  if (odoKm === null || liters === null || cost === null || !date) return null;
  if (odoKm < 0 || liters < 0 || cost < 0) return null;

  return {
    id,
    vehicleId,
    date,
    odoKm,
    liters,
    cost,
    isFullTank: raw.isFullTank === false ? 0 : 1,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    deleted: raw.deleted === true ? 1 : 0,
  };
}

function normalizeSettings(raw, userId) {
  const unitSystem = raw?.unitSystem === 'imperial' ? 'imperial' : 'metric';
  const currency =
    typeof raw?.currency === 'string' && /^[A-Z]{3}$/.test(raw.currency) ? raw.currency : 'IDR';
  return {
    userId,
    unitSystem,
    currency,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

async function readState(env, userId) {
  const [vehicles, logs, settings] = await env.DB.batch([
    env.DB.prepare(
      'SELECT id, name, initial_odo_km, created_at, updated_at, deleted FROM vehicles WHERE user_id = ?',
    ).bind(userId),
    env.DB.prepare(
      'SELECT id, vehicle_id, date, odo_km, liters, cost, is_full_tank, updated_at, deleted FROM logs WHERE user_id = ?',
    ).bind(userId),
    env.DB.prepare(
      'SELECT unit_system, currency, updated_at FROM settings WHERE user_id = ?',
    ).bind(userId),
  ]);

  return {
    vehicles: vehicles.results.map((row) => ({
      id: row.id,
      name: row.name,
      initialOdoKm: row.initial_odo_km,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deleted: row.deleted === 1,
    })),
    logs: logs.results.map((row) => ({
      id: row.id,
      vehicleId: row.vehicle_id,
      date: row.date,
      odoKm: row.odo_km,
      liters: row.liters,
      cost: row.cost,
      isFullTank: row.is_full_tank === 1,
      updatedAt: row.updated_at,
      deleted: row.deleted === 1,
    })),
    settings: settings.results[0]
      ? {
          unitSystem: settings.results[0].unit_system,
          currency: settings.results[0].currency,
          updatedAt: settings.results[0].updated_at,
        }
      : null,
  };
}

async function syncState(request, env, userId) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return json({ error: 'Expected an object body' }, { status: 400 });
  }

  // A tab can outlive its account (session swapped or expired). Reject writes
  // that announce a different owner so one account's data never lands in another.
  if (body.ownerId && body.ownerId !== userId) {
    return json({ error: 'Account changed; refusing to write stale data' }, { status: 409 });
  }

  const incomingVehicles = Array.isArray(body.vehicles) ? body.vehicles : [];
  const incomingLogs = Array.isArray(body.logs) ? body.logs : [];

  if (incomingVehicles.length > MAX_VEHICLES || incomingLogs.length > MAX_LOGS) {
    return json({ error: 'Too many records in one request' }, { status: 413 });
  }

  const vehicles = incomingVehicles.map(normalizeVehicle).filter(Boolean);
  const logs = incomingLogs.map(normalizeLog).filter(Boolean);
  const now = new Date().toISOString();
  const settings = body.settings ? normalizeSettings(body.settings, userId) : null;

  const statements = [];

  for (const vehicle of vehicles) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO vehicles (id, user_id, name, initial_odo_km, created_at, updated_at, deleted)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT (id, user_id) DO UPDATE SET
           name = excluded.name,
           initial_odo_km = excluded.initial_odo_km,
           updated_at = excluded.updated_at,
           deleted = excluded.deleted
         WHERE excluded.updated_at >= vehicles.updated_at`,
      ).bind(
        vehicle.id,
        userId,
        vehicle.name,
        vehicle.initialOdoKm,
        vehicle.createdAt,
        vehicle.updatedAt,
        vehicle.deleted,
      ),
    );
  }

  for (const log of logs) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO logs (id, user_id, vehicle_id, date, odo_km, liters, cost, is_full_tank, created_at, updated_at, deleted)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
         ON CONFLICT (id, user_id) DO UPDATE SET
           vehicle_id = excluded.vehicle_id,
           date = excluded.date,
           odo_km = excluded.odo_km,
           liters = excluded.liters,
           cost = excluded.cost,
           is_full_tank = excluded.is_full_tank,
           updated_at = excluded.updated_at,
           deleted = excluded.deleted
         WHERE excluded.updated_at >= logs.updated_at`,
      ).bind(
        log.id,
        userId,
        log.vehicleId,
        log.date,
        log.odoKm,
        log.liters,
        log.cost,
        log.isFullTank,
        now,
        log.updatedAt,
        log.deleted,
      ),
    );
  }

  if (settings) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO settings (user_id, unit_system, currency, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (user_id) DO UPDATE SET
           unit_system = excluded.unit_system,
           currency = excluded.currency,
           updated_at = excluded.updated_at
         WHERE excluded.updated_at >= settings.updated_at`,
      ).bind(userId, settings.unitSystem, settings.currency, settings.updatedAt),
    );
  }

  if (statements.length > 0) {
    await env.DB.batch(statements);
  }

  return json({ ...(await readState(env, userId)), serverTime: now });
}

async function deleteAccount(env, userId) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM logs WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM vehicles WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM settings WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId),
  ]);
}

export async function handleApi(request, env, user) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === '/api/state' && request.method === 'GET') {
    return json(await readState(env, user.id));
  }

  if (path === '/api/sync' && request.method === 'POST') {
    return syncState(request, env, user.id);
  }

  if (path === '/api/account' && request.method === 'DELETE') {
    await deleteAccount(env, user.id);
    return json({ ok: true });
  }

  return json({ error: 'Not found' }, { status: 404 });
}

export { json };
