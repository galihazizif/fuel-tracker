import { normalizeData } from './storage.js';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the sync server', 0);
  }

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.error ?? `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }
  return payload;
}

export function fetchSession() {
  return request('/api/auth/me');
}

export function signInWithGoogle(credential) {
  return request('/api/auth/google', { method: 'POST', body: { credential } });
}

export function signOutRequest() {
  return request('/api/auth/logout', { method: 'POST' });
}

export function deleteAccountRequest() {
  return request('/api/account', { method: 'DELETE' });
}

export function fetchRemoteState() {
  return request('/api/state');
}

export function pushState(data, ownerId) {
  return request('/api/sync', {
    method: 'POST',
    body: {
      ownerId,
      vehicles: data.vehicles,
      logs: data.logs,
      settings: data.settings,
    },
  });
}

export function syncBeaconPayload(data, ownerId) {
  return JSON.stringify({
    ownerId,
    vehicles: data.vehicles,
    logs: data.logs,
    settings: data.settings,
  });
}

function isNewer(incoming, current) {
  const incomingAt = incoming.updatedAt ?? '';
  const currentAt = current.updatedAt ?? '';
  if (incomingAt !== currentAt) return incomingAt > currentAt;
  // Equal timestamps: let a deletion win so a stale edit cannot resurrect data.
  return incoming.deleted === true && current.deleted !== true;
}

function mergeCollection(local, remote) {
  const merged = new Map();
  for (const record of local) merged.set(record.id, record);
  for (const record of remote) {
    const current = merged.get(record.id);
    if (!current || isNewer(record, current)) merged.set(record.id, record);
  }
  return [...merged.values()];
}

export function mergeData(local, remote) {
  if (!remote) return local;
  const incoming = normalizeData(remote);

  const settings =
    (incoming.settings.updatedAt ?? '') >= (local.settings.updatedAt ?? '')
      ? incoming.settings
      : local.settings;

  return {
    vehicles: mergeCollection(local.vehicles, incoming.vehicles),
    logs: mergeCollection(local.logs, incoming.logs),
    settings,
  };
}
