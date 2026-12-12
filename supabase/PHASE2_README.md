# Walk with LORD — Phase 2 database migration

This is an additive Supabase migration. It does not replace or edit `schema.sql`
and does not change the Phase 1 React screens.

## Before running
1. Back up the Supabase project.
2. Open `supabase/phase2_bible_knowledge_schema.sql`.
3. Review it, then run it in Supabase SQL Editor.
4. Confirm the new tables exist under Database → Tables.

## Important source decision still pending
The World English Bible has multiple editions:
- WEBP: standard Protestant book collection; omits Deuterocanon/Apocrypha.
- WEBU: Updated text with full ecumenical book set.
- WEB Classic: full ecumenical book set and uses Yahweh/Yah in the Old Testament.
- WEBC: Catholic book order.

Do not import until the exact edition is selected. The database is intentionally
canon-flexible. Do not set a default canon until its tradition/default display
policy is explicitly approved.

Official source/licensing:
https://www.ebible.org/engwebu/copyright.htm
https://www.ebible.org/find/show.php?id=engwebp
https://www.ebible.org/find/details.php?id=engwebu
https://www.ebible.org/find/show.php?id=eng-web-c

## Security
Published Bible content is readable by guests and signed-in users. No browser
client write policies are created. Import and editorial writes must happen via
trusted server/admin credentials. Never expose a Supabase service-role key in
frontend environment variables.

## Phase 1 preservation
No existing files are replaced. No frontend components, CSS, routes, auth,
conversation tables or user data tables are modified.
