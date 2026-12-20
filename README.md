# Science Sanctuary

Science Sanctuary is a browser-based classroom sound monitor displayed as one full-screen African savanna environment. Activate the scene to start or stop monitoring. The environment responds to the microphone's relative sound level; audio is not recorded or uploaded.

## Run locally

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Microphone access requires the user's permission and a secure browser context (localhost is supported).

## Checks

```sh
npm test
npm run typecheck
npm run build
```

The interface, illustrations, and sound analysis run locally in the browser. Audio is never recorded or uploaded. Cloud class sharing is optional and only sends names and avatar appearance data when you explicitly save a class.

## Saved characters and cloud class codes

Named characters are stored in this browser and remain after closing or reopening it. The Class tab can also publish the saved roster to Supabase and load it on another device with a seven-character code. A blank code generates one; a custom code must be seven letters or numbers. Codes are case-insensitive.

Cloud sharing sends character names and avatar appearance settings to your Supabase project. Photos are not included. Anyone who knows a class code can load that class, so use nicknames or initials rather than sensitive student information.

To enable cloud sharing:

1. In your Supabase project, run [`supabase/migrations/20261220000000_class_shares.sql`](./supabase/migrations/20261220000000_class_shares.sql) in the SQL Editor.
2. Deploy the `class-share` Edge Function with the Supabase CLI: `supabase functions deploy class-share`.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to your project URL and publishable/anon key. Restart Vite after changing the file.

The database tables are not directly accessible to browser clients. The Edge Function uses the server-side Supabase service-role key to save classes and applies per-IP rate limiting to code requests. Never put a service-role key in a `VITE_` variable or browser code.
