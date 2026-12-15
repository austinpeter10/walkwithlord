# Render deployment guide (Walk with LORD)

The deployed screenshots show that the production frontend was built without the public
Supabase URL and anon/publishable key. These values are embedded into the frontend at
build time by Vite. Adding them only to a local `.env` file will not configure Render.

## 1. Confirm the Render service type

For the current frontend-only deployment, use a Render **Static Site** connected to this
GitHub repository.

- Build command: `npm ci && npm run build`
- Publish directory: `dist`

If the existing Render service is configured differently, do not delete it yet; check
its service type and settings first.

## 2. Add frontend environment variables in Render

Open Render Dashboard -> the Walk with LORD Static Site -> Environment. Add:

- `VITE_SUPABASE_URL` = your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` = your Supabase anon/publishable key

Use the same public values as your working local `.env`. The key must be the anon/
publishable key, never the service-role/secret key.

Do not add `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `OPENAI_API_KEY`
as `VITE_` variables. Never expose backend secrets to browser code.

Save the environment changes and trigger a **Clear build cache & deploy** (or a fresh
manual deploy). Vite reads `VITE_` variables while building, so a redeploy is required.

## 3. Verify the deployment

After the deploy finishes:

1. Open the site in a private/incognito window or hard-refresh it.
2. Open Read the Bible. The connection warning should disappear and the catalogue
   should load (assuming the existing Supabase tables, published WEBU edition, and
   read policies are intact).
3. Open Bible Learning. The published learning path and lessons should load.
4. If either page still fails, open browser DevTools -> Network and inspect the failed
   Supabase REST request. Record its HTTP status and safe error message; do not share
   request headers, access tokens, or secret values.

## 4. Backend features

The current Express backend (`server/index.js`) serves `/api/chat` and development-only
preview endpoints. A Render Static Site does not run this Express server. If AI chat is
required in production, deploy a separate Render **Web Service** from this same repo:

- Build command: `npm ci`
- Start command: `npm run server`
- Add `OPENAI_API_KEY` as a backend-only secret environment variable.
- Add `SUPABASE_URL` and `SUPABASE_SECRET_KEY` only if a backend feature genuinely needs
  privileged Supabase access. The current local draft-preview endpoints are intentionally
  disabled in production.
- Set `VITE_API_BASE_URL` on the Static Site to the deployed backend URL, then rebuild.

Do not deploy the service-role key to the Static Site. The normal Bible Reader and
published Learning Hub use the browser's anon/publishable key and Supabase RLS.

## 5. Local files and GitHub

Keep `.env` and `.env.local` on your computer. Commit `.env.example` and
`.env.local.example` only. The project `.gitignore` excludes local environment files,
`node_modules`, and `dist`.
