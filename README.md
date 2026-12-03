# Southline Deal Calculator

Installable web app (PWA) for Southline Capital: deal calculator, portfolios, photos, map pins, PDF and CSV export.
Shared between three signed-in users. Hosted on Vercel, data in Supabase.

- `public/` the app (plain HTML, CSS and JavaScript, no build step)
- `public/config.js` Supabase project URL and anon key
- `api/resolve.js` Vercel function that expands Google Maps share links
- `supabase/setup.sql` database, access rules and photo storage; run once in the Supabase SQL editor

Updates: push to `main` and Vercel publishes automatically.

## Phone apps (iPhone and Android)

The same app is wrapped as a real iPhone and Android app with [Capacitor](https://capacitorjs.com):

- `ios/` and `android/` native projects, `capacitor.config.json` settings, `assets/` icon and splash sources
- `.github/workflows/android.yml` builds the APK in the cloud and publishes it at
  https://github.com/wallstedtmarcus143-cpu/southline-calculator/releases/latest/download/Southline.apk
- `.github/workflows/ios.yml` builds the iPhone app on a GitHub Mac and uploads it to TestFlight
- In the phone apps, `public/backend.js` saves PDF and CSV exports through the system share sheet,
  and map link lookups and password reset emails use the web address in `public/config.js`

A push to `main` updates the website, rebuilds the APK and sends a new TestFlight build.
