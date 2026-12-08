import {
  buildClearCookie,
  buildSessionCookie,
  createSession,
  destroySession,
  getSessionUser,
  upsertUser,
  verifyGoogleCredential,
} from './auth.js';
import { handleApi, json } from './api.js';

function publicUser(user) {
  return { id: user.id, email: user.email, name: user.name, picture: user.picture };
}

async function handleAuth(request, env, path) {
  if (path === '/api/auth/google' && request.method === 'POST') {
    if (!env.GOOGLE_CLIENT_ID) {
      return json({ error: 'Google sign-in is not configured on this server' }, { status: 500 });
    }

    let credential;
    try {
      ({ credential } = await request.json());
    } catch {
      return json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    if (typeof credential !== 'string' || credential.length === 0) {
      return json({ error: 'Missing Google credential' }, { status: 400 });
    }

    let profile;
    try {
      profile = await verifyGoogleCredential(credential, env.GOOGLE_CLIENT_ID);
    } catch {
      return json({ error: 'Google credential could not be verified' }, { status: 401 });
    }

    if (!profile.emailVerified) {
      return json({ error: 'Google account email is not verified' }, { status: 403 });
    }

    const user = await upsertUser(env, profile);
    const { token } = await createSession(env, user.id);

    return json(
      { user: publicUser(user) },
      { headers: { 'Set-Cookie': buildSessionCookie(token, request.url) } },
    );
  }

  if (path === '/api/auth/logout' && request.method === 'POST') {
    await destroySession(request, env);
    return json({ ok: true }, { headers: { 'Set-Cookie': buildClearCookie(request.url) } });
  }

  return json({ error: 'Not found' }, { status: 404 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    if (url.pathname.startsWith('/api/auth/')) {
      if (url.pathname === '/api/auth/me' && request.method === 'GET') {
        const user = await getSessionUser(request, env);
        return json({ user: user ? publicUser(user) : null });
      }
      return handleAuth(request, env, url.pathname);
    }

    const user = await getSessionUser(request, env);
    if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

    if (url.pathname === '/api/me' && request.method === 'GET') {
      return json({ user: publicUser(user) });
    }

    return handleApi(request, env, user);
  },
};
