# Walk with LORD — Reader QA Audit (14 Dec 2026)

## Scope
Reviewed the uploaded `project.zip` source archive: React/Vite reader, Express API routes, Supabase SQL files, package scripts, and global/reader CSS. This is a source inspection, not a live penetration test or a verification of the user's current browser session.

## Findings

### 1. Hinglish preview source is local-file-first in development — HIGH
`server/index.js` serves `/api/dev/bible-transliterations`. Unless `WWL_HINGLISH_PREVIEW_SOURCE=supabase` is set to exactly `supabase`, it reads the local release-candidate JSONL file. The React reader calls this endpoint for IRVHIN in development. Therefore, seeing Hinglish in the UI does not prove the imported Supabase transliterations are being read.

**Required action:** After confirming the intended local file path and server env, set `WWL_HINGLISH_PREVIEW_SOURCE=supabase` in the local server environment, restart the backend, and verify the request response for Genesis 1 contains the expected `verse_number`/`verse_text` rows. Do not expose the service-role/secret key to Vite or browser code.

### 2. Transliteration table migration is absent from uploaded repository — HIGH
The archive's `supabase/` directory does not contain a migration creating `public.bible_verse_transliterations`, its index, RLS policy, or grants. The user reports the migration was run manually in Supabase, but the repository should contain the exact migration used.

**Required action:** Add a versioned SQL migration containing the verified table definition, constraints, RLS policy and grants. Do not alter publication status or weaken the policy. Confirm it matches the live database before applying anywhere.

### 3. CORS is unrestricted — HIGH before public deployment
`server/index.js` uses `app.use(cors())`, allowing cross-origin browser requests from any origin.

**Required action:** Configure an explicit production allowlist from environment configuration, including the deployed frontend origin(s); keep localhost origins available only in development. Review credential/cookie behavior separately if authentication is added.

### 4. Local unpublished preview guard — POSITIVE
The preview routes require development mode, the explicit `WWL_ENABLE_LOCAL_BIBLE_PREVIEW=true` flag, a server-side Supabase secret, loopback host, and local origin. The route checks IRVHIN is Hindi and unpublished. Preserve these checks. Do not enable this route in production.

### 5. Reader fallback can conceal missing Hinglish data — MEDIUM
`displayVerseText` falls back to `verse.verse_text` when a Hinglish row is absent. The UI has a chapter-level warning if any verse is missing, but a user can still see Devanagari mixed into a Hinglish-selected chapter.

**Required action:** In Hinglish mode, do not silently substitute Devanagari. Show a per-chapter loading/error/missing state or explicit per-verse unavailable state. Keep Hindi text available only after the user switches to Hindi.

### 6. QA automation and responsive coverage — NOT YET VERIFIED
The archive contains CSS breakpoints and mobile styles, but source inspection cannot certify all routes at all viewport sizes. No automated browser test suite was identified in `package.json`.

**Required action:** Add repeatable smoke tests for 320, 360, 375, 393, 430, 600, 768, 1024, 1280, 1440 and 1920 CSS-pixel widths; include portrait/landscape where relevant. Test Home, Bible Reader, Bible Chat, Daily Verse, My Bible Space, Prayer Journal, Faith Journey, Settings, dialogs and navigation. Check horizontal overflow, clipping, keyboard focus and touch target sizes.

### 7. Secret-bearing archive — SECURITY ACTION
The uploaded archive includes a `.env` file. This report does not reproduce or inspect its values.

**Required action:** Ensure `.env` is never committed or included in future archives. If the archive contains a live Supabase secret that has not already been rotated, rotate it in Supabase and update the local server environment. `.gitignore` currently excludes `.env`, but this does not remove an already tracked file or scrub prior Git history.

## Release gates
- [ ] Confirm the local app is using Supabase transliteration rows, not the JSONL preview file.
- [ ] Verify Genesis 1, Psalms 23, Matthew 1 and Revelation 1 response rows and verse counts.
- [ ] Verify 31,104 imported records and zero missing source-verse mappings (already reported by user SQL results; repeat after any correction).
- [ ] Add and review the transliteration table migration in the repository.
- [ ] Fix Hinglish missing-row fallback so Devanagari is never silently displayed in Hinglish mode.
- [ ] Restrict CORS for production.
- [ ] Confirm RLS policy still blocks public reads while IRVHIN is unpublished.
- [ ] Complete responsive QA across all listed routes and viewport widths.
- [ ] Complete independent native-speaker and theological review before publishing IRVHIN.
- [ ] Verify source attribution and CC BY-SA 4.0 obligations for the Hindi source and indicate modifications/derivative transliteration appropriately.

## What this audit does not claim
- It does not claim a full production security audit or penetration test.
- It does not independently connect to the user's Supabase project.
- It does not verify the current browser runtime or every device layout.
- It does not certify linguistic or theological accuracy of all 31,104 transliterations.
- It does not authorize publishing IRVHIN.
