# Southline Deal Calculator

Installable web app (PWA) for Southline Capital: deal calculator, portfolios, photos, map pins, PDF and CSV export.
Shared between three signed-in users. Hosted on Vercel, data in Supabase.

- `public/` the app (plain HTML, CSS and JavaScript, no build step)
- `public/config.js` Supabase project URL and anon key
- `api/resolve.js` Vercel function that expands Google Maps share links
- `supabase/setup.sql` database, access rules and photo storage; run once in the Supabase SQL editor

Updates: push to `main` and Vercel publishes automatically.
