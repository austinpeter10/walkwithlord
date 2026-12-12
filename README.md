# Walk with LORD

A responsive, cream/beige/warm-brown Bible-guided companion web app. The product is free for every user: no subscriptions, premium tiers, paywalls or user payments.

## Free access promise
- No user payments, subscriptions, premium tiers, or paywalls.
- All users get the same core features without payment barriers.
- The project owner still needs to fund hosting, database and AI API usage; configure sensible abuse protection and budgets without introducing paid user tiers.

## Included
- Onboarding with English, Hindi and Hinglish app/Bible language selection
- Name, age and optional gender profile
- Guest-first experience
- AI Bible chat with server-side OpenAI integration
- Sensitive-topic-aware system instructions
- Daily verse starter set and Ask about this verse
- Private local prayer journal
- Conversation history
- Optional personal memory toggle
- Faith journey / milestones
- Optional Supabase email authentication foundation
- Supabase row-level security schema
- Austin Peter credit on the welcome screen and footer

## Run locally
1. Install Node.js 20+.
2. Copy `.env.example` to `.env`.
3. Run `npm install`.
4. Add `OPENAI_API_KEY` to `.env` to enable live AI responses.
5. Run `npm run dev`.
6. Open the Vite URL printed in the terminal (usually http://localhost:5173).

Without an API key, chat uses a clearly limited local fallback reflection. This is not the full AI service.

## Enable cloud accounts
1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL editor.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env`.
4. Enable Email auth in Supabase.
5. Restart the app.

Important: this starter wires optional sign-in but does not yet migrate local guest content to cloud storage or sync conversations/journals. Cloud persistence must be implemented and tested before claiming cross-device history. The included RLS schema is the security foundation.

## Deploy
- Frontend: deploy the Vite app to Vercel or Netlify.
- Backend: deploy `server/index.js` to Render, Railway or another Node host.
- Set `OPENAI_API_KEY` and `OPENAI_MODEL` only in the backend environment.
- Configure the frontend `/api` proxy or set up a production API base URL and CORS allowlist.
- Set Supabase variables in the frontend build environment if enabling auth.

## Privacy and safety before public launch
- Guest data is stored in browser localStorage and can be cleared by the user; it is not encrypted and is not shared across devices.
- Do not describe localStorage as secure vault storage.
- The included Supabase RLS schema restricts ordinary user queries to that user's rows, but project owners/service-role holders can still technically access hosted database contents.
- For the stronger promise that administrators cannot read stored content, implement client-side encryption with user-controlled keys, key recovery, encrypted backups, and a threat-model review. AI processing still needs access to the message while producing a response.
- The current UI sign-in is a foundation only; private cloud sync and encrypted client-side storage are not yet wired.
- Review age gating, child safety, crisis flows, privacy policy, terms, data deletion, rate limiting, abuse prevention, logging minimization, and regional legal requirements before launch.
- The sample verse wording is a small starter set. Verify wording/licensing for your selected Bible translation before publishing. Hindi wording is a paraphrase, not a claim to a specific translation.
- The AI is not Jesus or God and must never claim to speak directly for God. It is not a substitute for emergency, medical, legal, pastoral or mental-health support.

## Structure
- `src/App.jsx` — React app and user experience
- `src/styles.css` — responsive visual system
- `server/index.js` — OpenAI-backed chat API and safety prompt
- `supabase/schema.sql` — optional private-user tables with RLS
