# Project consolidation notes

- `server/index.js` is the single Express API entry point used by `npm run dev`.
- The local `/api/dev/learning` endpoint is registered in that entry point and shares the loopback/non-production guard used by the local Bible preview endpoints.
- The backend secret key is read only by Express. It is not exposed to the Vite client.
- Local draft preview is read-only and does not change Supabase publication status.
- `.env` and `.env.local` are excluded from the distributed project package. Create local copies from the example files.
- `node_modules/` and `dist/` are generated artifacts and are excluded; install dependencies with `npm ci` and generate a fresh build with `npm run build`.
