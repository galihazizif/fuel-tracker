# FuelTrack

A small React app for tracking refuels, distance and fuel consumption per vehicle, with
Google sign-in and multi-device sync backed by Cloudflare Workers + D1.

## Features

- Multiple vehicles, each with an initial odometer baseline
- Refuel logging with odometer validation (digits only, must exceed the previous reading)
- Consumption in `L/100km` (metric) or `MPG` (imperial), shown together with `km/L` / `L/100km`
- Metric/imperial toggle and 8 currencies in the header
- Google account sign-in; data syncs across devices and is scoped per account
- Offline-friendly: edits are cached locally and pushed when the network returns

## Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4
- **Backend**: a single Cloudflare Worker that serves the SPA and the `/api/*` routes
- **Database**: Cloudflare D1 (SQLite)
- **Auth**: Google Identity Services ID token, verified server-side with `jose`, exchanged for
  an HttpOnly session cookie

```
src/                 React app
  lib/units.js       metric/imperial conversions (canonical storage is km + litres)
  lib/stats.js       consumption + distance aggregation
  lib/storage.js     local cache (with tombstones for deletes)
  lib/sync.js        API client + merge rules
  lib/useFuelTracker state, sync loop, auth
worker/              Cloudflare Worker
  index.js           routing: /api/auth/*, /api/*, SPA fallback
  auth.js            Google ID token verification, sessions
  api.js             /api/state, /api/sync, /api/account
migrations/          D1 schema
```

## Local development

```bash
npm install
cp .env.example .env.local          # then fill in VITE_GOOGLE_CLIENT_ID

npm run db:migrate:local            # create local D1 tables
npm run dev:api                     # Worker on http://localhost:8787
npm run dev                         # Vite on http://localhost:5173 (proxies /api)
```

`npm run dev` proxies `/api` to the Worker so cookies stay same-origin during development.

## Google sign-in setup

1. In Google Cloud Console create an **OAuth 2.0 Client ID** of type *Web application*.
2. Add authorised JavaScript origins, e.g. `http://localhost:5173` and your production domain.
   No redirect URI is needed — the app uses the Google Identity Services button.
3. Put the client ID in both places:
   - `.env.local` → `VITE_GOOGLE_CLIENT_ID=...` (browser)
   - Worker secret → `npx wrangler secret put GOOGLE_CLIENT_ID` (server-side verification)

The Worker verifies the ID token's signature, issuer and audience before creating a session, so
a forged credential is rejected even if someone calls the API directly.

## Deploying to Cloudflare

```bash
# 1. Create the database and copy its id into wrangler.toml
npx wrangler d1 create fuel-tracker

# 2. Apply the schema remotely
npm run db:migrate:remote

# 3. Store the OAuth client id as a Worker secret
npx wrangler secret put GOOGLE_CLIENT_ID

# 4. Build the SPA and deploy the Worker (also serves assets)
npm run deploy
```

`wrangler.toml` binds the built `dist/` folder as static assets with
`run_worker_first = ["/api/*"]`, so API routes hit the Worker while every other path falls back
to the SPA.

Add your production origin to the Google OAuth client's authorised JavaScript origins before
testing sign-in.

## Data model notes

- Records are stored canonically in **km and litres**, so switching units never rewrites or
  loses precision.
- Ids are generated on the client and namespaced by `user_id`, so two accounts can never collide.
- Deletes are tombstones (`deleted = 1` with an `updated_at`) and are retained for 30 days, which
  lets devices that were offline learn about the deletion instead of resurrecting the row.
- Sync is last-write-wins per record on `updated_at`; settings merge the same way.
- API responses are `Cache-Control: no-store` and the sync endpoint rejects writes whose declared
  `ownerId` no longer matches the session, so data cannot leak between accounts.

## Migrating existing local data

Data from the earlier local-only version (`fuel-tracker:v2:*` or `fuelio_*`) is migrated
automatically on first load. After signing in, that local data is merged with the account's
server data and uploaded.
