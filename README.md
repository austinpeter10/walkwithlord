# Walk with LORD

A free Bible-reading and learning application built with React, Vite, Express and Supabase.

## Project status

This package consolidates the project files in the supplied archive and includes the work represented there:

- Bible Reader with WEBU English and Hindi IRV/IRVHIN edition support.
- Hindi and natural Hinglish reading-script support through the transliteration API.
- Bible Learning UI with English, Hindi and Hinglish lesson content.
- A local-only preview API for development-only Bible and learning content; normal Learning Hub mode reads published content from Supabase.
- Existing AI companion API route and its safety-oriented system instructions.
- Supabase SQL migrations, curriculum seed scripts, import/validation tools and QA documentation.

**Learning content status:** the initial 10 Bible Learning lessons have been published in English, Hindi and Hinglish in the configured Supabase project. The local draft-preview mode is optional and must remain disabled when testing the published Learning Hub. Bible topic records and other Bible editions have their own separate publication states.

**Free product requirement:** Walk with LORD is intended to remain free for everyone. This project does not add subscriptions, premium tiers, paywalls or user payments.

## Requirements

- Node.js 20 or 22 LTS
- npm
- Supabase project with the migrations and Bible data already applied
- Optional OpenAI API key for AI Companion features

## Setup on Windows

1. Extract this folder.
2. Open the extracted `project` folder in VS Code.
3. Open the VS Code terminal in this folder.
4. Install dependencies:

   ```powershell
   npm ci
   ```

5. Copy `.env.example` to `.env` and fill in your own values:

   ```powershell
   Copy-Item .env.example .env
   ```

   Required frontend values:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (publishable/anon key only)

   Backend values:
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY` (service-role/secret key; backend only)

   Optional:
   - `OPENAI_API_KEY` for AI Companion
   - `OPENAI_MODEL` (defaults to `gpt-4.1-mini`)

6. Start the app:

   ```powershell
   npm run dev
   ```

7. Open the Vite URL shown in the terminal (normally `http://127.0.0.1:5173`).

The `dev` command starts the Vite frontend and Express API together. The API listens on port `8787` by default.

## Local unpublished Bible Learning preview

Use this only when you need to review unpublished Bible Learning content or the unpublished IRVHIN/Hinglish Bible preview locally. Normal users still see only published content through Supabase RLS.

1. Copy `.env.local.example` to `.env.local`:

   ```powershell
   Copy-Item .env.local.example .env.local
   ```

2. Add this setting to the root `.env`:

   ```dotenv
   WWL_ENABLE_LOCAL_BIBLE_PREVIEW=true
   ```

3. Confirm the backend `.env` has `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`). Do not put the secret key in any `VITE_` variable.
4. Stop the running app with `Ctrl+C`, then restart:

   ```powershell
   npm run dev
   ```

5. Open Bible Learning and look for the **LOCAL DRAFT PREVIEW** banner. For the local IRVHIN/Hinglish reader preview, select the Hindi edition and switch the reading script as appropriate.

The preview endpoints are restricted to non-production requests from loopback hosts/origins and the server binds to `127.0.0.1` when enabled. They are read-only and do not change publication statuses. Disable it by setting `WWL_ENABLE_LOCAL_BIBLE_PREVIEW=false` and removing `.env.local`.

## Supabase files

SQL files are in `supabase/`. Importer scripts and validation artefacts are in `tools/`.

- Apply only migrations that are not already applied.
- Do not rerun Bible importers against an already imported edition unless intentionally performing a controlled migration.
- Do not publish IRVHIN, Hinglish transliterations or learning curriculum until the required content and editorial reviews are complete.
- Do not modify the published WEBU Bible text as part of learning-content work.

The Hindi/Hinglish importer folders contain source and generated validation material. They are retained for provenance and repeatable validation, not because the import should be run again now.

## Useful commands

```powershell
npm run dev       # Frontend + API
npm run build     # Production frontend build
npm run preview   # Preview the production frontend build
npm run server    # API only
```

## Security and files

- `.env`, `.env.local`, `node_modules/`, `dist/`, Python bytecode and OS/editor files are intentionally excluded from this clean source package.
- Never commit or share backend secret keys.
- If a Supabase service-role/secret key was included in an earlier shared ZIP, rotate it in Supabase and update your local `.env`.
- Only the Supabase publishable/anon key belongs in `VITE_SUPABASE_ANON_KEY`.
- Keep `.env` and `.env.local` untracked.

## QA

See `docs/QA-CHECKLIST.md` for the manual Bible Reader, Hinglish and responsive checks. See `docs/quality-assurance/` for the existing reader audit report.


## Render deployment

See [`docs/RENDER-DEPLOYMENT.md`](docs/RENDER-DEPLOYMENT.md). The production frontend must be built with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured in Render's Static Site environment. These are build-time Vite variables; save them in Render and redeploy. Never upload `.env` or `.env.local` to GitHub.
