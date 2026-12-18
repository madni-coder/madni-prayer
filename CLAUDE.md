# CLAUDE.md

**Raahe Hidayat** is an Islamic community app for Bilaspur (BSP). It covers masjid jamat times, prayer times, Qibla, the Quran and Kanzul PDFs, tasbih/zikr/durood counters with weekly rewards, notices, events and registrations, a masjid-committee portal, a local store directory and a job portal.

It's one Next.js codebase shipped two ways:
- **Web + API**: deployed on Vercel at `https://raahehidayat.vercel.app`. It's the only place the API routes run.
- **Mobile**: Tauri 2 Android (`com.prayer.madni`) and iOS (`com.prayer.raahe`). These ship a static export (`out/`) that calls the Vercel API over HTTPS.

## ⚠️ Rule #1: every change must work in the Tauri mobile app, not just the browser
The Android/iOS apps are **not native**. They're this same Next.js code running as a **static export inside a Tauri WebView**. A feature that only works in `npm run dev` in a desktop browser is **not done**. Before calling any change complete, check it against the list below.
- **No server code in pages.** There is no Node server in the app, so no server components that fetch data, no `cookies()`/`headers()`, no server actions and no `getServerSideProps`. Pages are client components (`"use client"`) that fetch through `apiClient`.
- **All data goes through `apiClient`** (`src/lib/apiClient.js`). It hits `https://raahehidayat.vercel.app` in the app. Never hardcode a relative `fetch("/api/...")` that skips it. If you use raw `fetch`/`axios`, prefix `NEXT_PUBLIC_API_BASE_URL` when `NEXT_PUBLIC_TAURI_BUILD === "1"`.
- **New API routes must be CORS-safe.** The app calls cross-origin from `tauri://localhost` / `http://tauri.localhost`. They also have to be **deployed to Vercel** before the app can use them, and older app versions already in users' hands keep calling the old API shape, so keep API changes backward-compatible.
- **No new dynamic route segments** (`[id]`) for user-facing pages. Use query params (`?id=`) with `useSearchParams` inside `<Suspense>`. If a segment is unavoidable, add `generateStaticParams` with the `__placeholder` fallback pattern.
- **Native features go through Tauri plugins, not web APIs alone.**
  - External links: `@tauri-apps/plugin-opener`, falling back to `window.open`. `target="_blank"` doesn't work.
  - Location: `@tauri-apps/plugin-geolocation`. Haptics: `plugin-haptics`. Notifications: `@choochmeque/tauri-plugin-notifications-api`. OS detection: `plugin-os`.
  - Always `await import(...)` them inside effects/handlers and wrap them in try/catch with a browser fallback.
  - A **new** plugin also needs the Rust crate in `src-tauri/Cargo.toml`, registration in `src-tauri/src/lib.rs`, a permission in `src-tauri/capabilities/default.json`, and the stub entry in `src/lib/tauri-stubs.js` + `next.config.mjs`.
  - It also means a **new store release**, unlike a pure web/API change.
- **Permissions:** anything needing camera, location, the compass (DeviceOrientation on iOS), file access or notifications needs Android `AndroidManifest.xml` / iOS `Info.plist` entries (`fix-ios-plist.sh`) and a user-gesture permission request on iOS.
- **Browser-only APIs to avoid or guard:** `window.open`, downloads via `<a download>`, `alert`/`confirm`/`prompt` (they behave poorly in the WebView; use toasts or modals), blob/object URLs across navigation, service workers and Web Push (the app uses FCM via the Tauri plugin), and `navigator.share` without a fallback.
- **Guard `window`/`document`/`localStorage`.** `next build` still prerenders pages at build time, so access these only inside `useEffect` or handlers.
- **Mobile layout:** account for safe areas/notch (`env(safe-area-inset-*)`, the `IosClassSetter` class), the fixed `TopNav`, touch targets and small screens. Don't rely on hover.
- **Assets:** use `next/image` only with `unoptimized` behaviour in mind (`images.unoptimized` in the Tauri build), or plain `<img>`. Files in `public/` get bundled into the app, so keep them small.
- **How to verify:** `npm run android:dev` (hot reload on emulator/device) or `npm run ios:dev`. At minimum, run `npm run build:tauri` and make sure the static export succeeds. It restores the parked folders itself.

## ⚠️ Rule #2: don't break the logic on Qibla, Games and Quran
For any change to `src/app/qibla/page.js`, `src/app/games/*` or `src/app/quran/page.js`, work on the frontend/UI only and leave the working logic untouched: compass/location/Qibla direction, game play/sound/mic, and PDF fetching/opening.
If a logic change is truly unavoidable, say so first, keep it minimal, and verify that the direction, the games and the PDF viewer still work, in the Tauri app too.

## Stack
- Next.js 16 (App Router), React 19.1, plain **JavaScript** (no TS in `src`, `strict: false`). Path alias `@/*` → `src/*`.
- Tailwind 4 + DaisyUI 5, `forest` theme only (`src/app/globals.css`, `data-theme="forest"` in the root layout). Icons: `lucide-react`, `react-icons`. Toasts: `react-toastify`. Animation: framer-motion, gsap. Rich text: TipTap. PDFs: `pdfjs-dist` with assets in `public/pdfjs`.
- Postgres on Supabase via **Prisma 6** (`prisma/schema.prisma`). Supabase is also used for Storage buckets (`notice`, `committee`, `Quran`, …), Auth (the `/api/auth/*` user accounts) and realtime (home page).
- Push: Firebase Cloud Messaging **topics**. `firebase-admin` runs on the server and `@choochmeque/tauri-plugin-notifications-api` on device. No device-token table.
- HTTP client: `src/lib/apiClient.js` (axios). Its base URL is `NEXT_PUBLIC_API_BASE_URL`, falling back to `window.location.origin`. It rewrites `localhost` → `10.0.2.2` on the Android emulator.

## Commands
```bash
npm run dev            # next dev on 0.0.0.0:3000, webpack mode (NEXT_DISABLE_TURBOPACK=1)
npm run build          # Vercel build: move-api, prisma generate, prisma migrate, next build
npm run build:tauri    # scripts/build-tauri.js: sync-version → download-quran-pdfs → park api/admin/login → static export to out/ → restore (tauri beforeBuildCommand)
npm run ota:publish    # OTA frontend update to installed apps, no store release (see "OTA frontend updates")
npm run lint           # eslint (next/core-web-vitals)
npm run db:generate    # prisma generate
npx prisma migrate dev --name <name>   # new migration (uses DATABASE_DIRECT_URL)
npm run android:dev    # sets devUrl to LAN IP, then hot-reload on emulator/device
npm run android:build  # release AAB/APK
npm run ios:dev        # opens Xcode
npm run ios:appstore   # archive + export IPA (build-ios-appstore.sh → ipa_output/)
node scripts/push-doctor.js   # diagnose FCM/push config
```
There are no tests. To verify a change, run `npm run lint` and exercise it in `npm run dev`.

## The API-folder shuffle (important)
Static export can't contain route handlers, and the admin panel must not ship in the app, so folders are moved around:
- `move-api` (dev/build): `src/utils/api` → `src/app/api`
- `build:tauri` (`scripts/build-tauri.js`) parks `src/app/{api,admin,login}` in `src/utils/` for the `next build`, then **always moves them back**, even on failure or Ctrl+C. The admin panel and `/login` are therefore **web-only**; `out/` never contains them (the build fails if it does).

The normal state is `src/app/{api,admin,login}` populated and `src/utils/` empty. `build:tauri` restores a leftover `src/utils/<name>` on its next run, and refuses to continue if both copies exist. **Never edit both copies.**

Consequences for the static (Tauri) build:
- Pages must be client-renderable. Detail pages take **query params**, not dynamic segments: `?id=` via `useSearchParams` in `*Client.js` components wrapped by a `page.js`, e.g. `events/view`, `local-stores/viewStore`, `masjidLists/viewThisMasjid`.
- The few `[slug]`/`[id]` routes (mostly under `admin/`) need `generateStaticParams`. The existing ones fetch the live Vercel API and fall back to a `__placeholder` param. Copy that pattern.
- `@tauri-apps/*` packages must never execute server-side. `next.config.mjs` aliases them to `src/lib/tauri-stubs.js` for the server/node bundle only. Keep the turbopack alias scoped to `node`, or push silently breaks on device (see the comment there). Import Tauri plugins with dynamic `await import(...)` inside effects/handlers.

## Layout
```
lib/                  # REAL server libs (repo root, outside src)
  prisma.js           #   singleton PrismaClient, forces pgbouncer=true + connection_limit
  supabase.js         #   anon Supabase client (null if env missing)
  push.js             #   FCM: sendTopicPush, updateTopicSubscriptions, PUSH_TOPICS, APNs→FCM token exchange
src/lib/
  apiClient.js        # axios instance — use for all client → API calls
  prisma.js           # re-export of ../../lib/prisma
  supabase.js         # broken self re-export — import root lib/supabase instead
  firebaseClient.js   # web FCM config + service-worker URL (public/firebase-messaging-sw.js)
  tauri-stubs.js      # server-side no-op stubs for Tauri plugins
src/context/          # one React context per domain; all mounted in AppProviders.js
src/components/       # shared UI (AppInitializer, UpdateBanner, ErrorPopup, loaders, …)
src/app/              # pages (public) + admin/ + api/
src-tauri/            # Rust shell (lib.rs = plugin registration only), tauri.conf.json, gen/android, gen/apple
prisma/               # schema + migrations
scripts/              # build helpers (version sync, identifiers, dev URL, push doctor)
```

### Data flow pattern
Page → `useXContext()` → `apiClient` → `src/app/api/<route>/route.js` → Prisma/Supabase.
- Each context (`src/context/*Context.js`) has `fetchAll` with a fetched-once ref and an in-flight promise ref (dedupes calls; pass `{ force: true }` to refetch), plus CRUD helpers and `getById`. Follow this shape when adding a domain.
- `AppProviders` nests every provider. `AppInitializer` fires most `fetchAll`s on app mount. New providers go in both if they need eager data.
- API routes return `NextResponse.json`, usually `{ error }` with a status on failure. Uploads use `request.formData()` and go to a Supabase Storage bucket via the **service role** key. Routes that are hit cross-origin set `export const dynamic = "force-dynamic"` and/or explicit CORS/OPTIONS handlers.
- CORS is set in three places: `middleware.js`, `next.config.mjs` `headers()` and `vercel.json`. The app on device calls cross-origin, so new routes must keep working with it.

### API routes (`src/app/api`)
`all-masjids`, `api-jamatTimes`, `api-prayerTimes` (scrapes the islamicfinder widget), `api-quran`, `kanzul`, `pdf-proxy`, `api-notice`, `api-rewards`, `api-tasbihUsers`, `api-zikr`, `api-job-lists`, `api-job-seekers` (+`/auth`), `local-stores`, `auth/{login,register,delete}` (Supabase Auth + `User` table), `events` + `events/[slug]` + `events/[slug]/submit` (public), `admin/events` (+`[slug]`, `[slug]/submissions`, `reorder`), `committee-events`, `committee-event-responses`, `masjid-committee` (+`/login`), `masjid-committee-event`, `push/topics`, `version`. (`bundled-version/` is an empty folder.)
- `api-job-lists` POST is also called by the **public** `jobPortal/postJob` page, not just admin, and it sends a `job_portal` push.

### Domain models (Prisma)
`AllMasjid` (jamat times, committee login via `loginId`/`password`, imaam/moizzan), `AuthCode` (`auth_codes`: OTPs, OAuth handoffs, failed-password records), `TasbihUser` (durood counts, weekly + history JSON), `Reward` (weekly winners), `Zikr`, `NoticeImage`, `FileTable` (the 30 para PDF URLs), `User`, `LocalStore`, `JobList`, `JobSeeker`, `EventPage` (a form builder: `schemaFields` JSON, `slug`, `gender`, `position`) → `EventSubmission`, `CommitteeEvent` → `CommitteeEventResponse` (one per masjid per event). Newer models use snake_case `@map` columns. Match that convention per model.

## Navigation / how pages open
- The home page (`src/app/page.js`) is a grid of section cards. Each is a `CardLink` (`src/components/CardLink.client.js`). On tap it calls `router.push(href)`, injects a full-screen `#global-navigation-loader` overlay into `document.body`, and polls `location.href` every 100 ms. The overlay is removed once the URL changes, or after 10 s.
- **No cards around page content:** forms, lists and other UI sit directly on the page's own background. Don't wrap them in a card/panel surface (`bg-base-200`, `rh-card`, bordered/shadowed boxes). Use spacing and headings to group things. Exception: the home section cards keep their original style.
- **Theme / touch / loader:** DaisyUI `forest` is re-skinned to Emerald & Gold in `globals.css` (`@plugin "daisyui/theme"`), so prefer `base-*`/`primary`/`secondary` and the `rh-*` tokens over raw Tailwind palette colours. `TouchFeedback` (root layout) adds a gold ripple + light haptic (`src/lib/haptics.js`) to every tappable element on click; mark an element `data-no-touch-fx` if it does its own haptic (e.g. the tasbih counter). Page-open/loading states use `RhLoader` (logo `public/logo-sm.png` with a gold sweep); `CardLink` injects the same markup.
- `TopNav` is rendered in the root layout and hides itself on `/admin`, `/login` and `/pdf-viewer`. `BottomNav` exists but is commented out. Full-screen modals add `body.bottom-nav-hidden`.
- The admin area has its own `admin/layout.js`, with `AdminSidebar` and the logout that clears the cookie.
- Detail pages are opened with query strings (`/events/view?slug=…`, `/local-stores/viewStore?id=…`) so they work in the static export (see above).
- External links in the app: use `@tauri-apps/plugin-opener` (`open`/`openUrl`), falling back to `window.open`. See `jamat-times/page.js` and `UpdateBanner`. A plain `<a target="_blank">` is not reliable inside the Tauri WebView.

## PDF viewing (Quran / Para / Surah / Kanzul Imaan)
The source PDFs live in **Supabase Storage**: bucket `Quran`, the `FileTable` rows for the 30 paras, `Quran/<surah name>.pdf`, and `Kanzul Imaan/`. They're opened **in-app on `/quran`**, not by navigating. Para and Surah behave differently on web and in the app:
- **In the app (Tauri), Para and Surah work offline.** `build:tauri` runs `scripts/download-quran-pdfs.js` first. It pulls every para and surah through the live `/api/api-quran` into `public/quran-pdfs/para-<n>.pdf` and `surah-<n>.pdf`, which are gitignored and get bundled into the app. The page then opens `/quran-pdfs/...` directly, with no API call. The script skips files it already has and fails the build if a download fails or isn't `%PDF`. **Adding a surah** means editing `src/app/quran/surahs.json` (shared by the page and the script), uploading `Quran/<name>.pdf` to Supabase, and shipping a new store release.
- **On web, Para and Surah go through the proxy.** Para: `GET /api/api-quran` returns the `FileTable` rows, matched by `id === para number`. Surah: `GET /api/api-quran?surah=<name>` returns `fileUrl`. The URL is wrapped as `/api/pdf-proxy?url=<encoded>`.
- **Kanzul Imaan is always online, on both web and app.** `GET /api/kanzul` returns `fileUrl`, which is opened via `/api/pdf-proxy`. In Tauri, `NEXT_PUBLIC_API_BASE_URL` is prefixed and it uses raw `axios`, not `apiClient`. It isn't bundled because it's large.
- **`pdf-proxy`** only allows the `NEXT_PUBLIC_SUPABASE_URL` host. It forwards `Range`, adds CORS and sets a 1-year cache.
- **The reader** is a fixed full-screen modal (`z-[120]`) that renders `<ClientPdfViewer file={readerUrl} zoom={zoom} />`, with zoom from 0.5× to 3× in 0.25 steps.
- **`src/app/pdf-viewer/ClientPdfViewer.js`**:
  - It dynamic-imports pdf.js from `/pdfjs/pdf.min.mjs` (`webpackIgnore`, worker `/pdfjs/pdf.worker.min.mjs`). It's not bundled, so update `public/pdfjs` together with `pdfjs-dist`.
  - It `fetch`es the **whole file** into an ArrayBuffer and renders the first 3 pages up front. The rest render lazily via `IntersectionObserver` (`rootMargin: 500px`).
  - Each page is drawn to a canvas at scale 1.5 and stored as a JPEG (0.9) data URL in `<img>`. Zoom sets the image width, so layout reflows. Memory grows with the number of pages viewed.
- **`/pdf-viewer?file=<url>&title=<t>`** is the same viewer as a standalone page with a Close button. No current code navigates to it.
- The `/quran` page also has a "Reminder Note" kept only in localStorage (`theme_note`, `theme_note_history`).

Committee event PDFs (`CommitteeEvent.pdfAttachments`, bucket `committee`) are **not** using the viewer. `committee/rhPrograms` renders them as `<a href target="_blank">`.

## Auth (all lightweight, client-side)
- **Admin** (`/admin/*`): `src/app/login/page.js` compares against hardcoded credentials and sets the cookie `isAuthenticated=true`. `middleware.js` only checks that cookie. API routes have **no auth**.
- **Masjid committee** (`/committee/*`): `POST /api/masjid-committee/login` with body `{ masjidId, password }`. Despite its name, `masjidId` is matched against `AllMasjid.loginId`, and `password` is compared as an int. State lives in localStorage (`masjidCommittee_*`).
- **Job seekers**: `POST /api/api-job-seekers/auth` compares a **plaintext** `JobSeeker.password` (default `password123`). Signup is `POST /api/api-job-seekers`. The session is kept in localStorage (`jobSeekerId`, `jobSeekerEmail`, `jobSeekerAuth`).
- **App users** (`/myProfile` → `src/components/AuthPanel.client.js`): phone OTP, Google, Apple, email-or-phone + password, forgot password (OTP → new password). The client keeps `userData` in localStorage (tasbih/zikr read it). Server helpers + all limits live in `lib/auth.js` (self-check `node scripts/check-auth.mjs`).
  - `POST /api/auth/otp/send` `{ phone|email, purpose: login|reset }` and `/otp/verify` (`+ code`, `newPassword` for reset) → `{ user, needsProfile }`. OTPs are HMAC-hashed (`AUTH_SECRET`) in `auth_codes`: 4 digits, 5 min TTL, 5 wrong tries, 30 s resend cooldown, 5/hour + 10/day per number, 20/hour per IP. SMS via apitxt, email via Resend; without keys in dev the OTP is printed to the server log. `AUTH_TEST_PHONE`/`AUTH_TEST_OTP` is the store-review login.
  - `/api/auth/login` takes `{ email|phone|identifier, password }`. `User.passwordHash` (scrypt) wins; old email accounts without it fall back to Supabase Auth. 8 wrong passwords / 15 min per identifier → 429. `password` (plaintext) is legacy and no longer written.
  - Google/Apple = Supabase OAuth on the web page `/auth/social`, which posts the token to `/api/auth/oauth`. In the app, `AuthPanel` opens that page in the **system browser** (Google blocks WebView sign-in) with a random `nonce` and polls `POST /api/auth/oauth { poll }` until it's done. No deep-link plugin, so it ships via OTA.
  - **Native sign-in (no browser):**
    - Android Google already uses `tauri-plugin-google-auth` (store build 9.6.0+). `AuthPanel` gets an `idToken`, calls Supabase `signInWithIdToken` and then `/api/auth/oauth { access_token }`. On any error it falls back to the browser flow.
    - iOS (store build 9.7.0+):
      - Apple uses `tauri-plugin-sign-in-with-apple`. It is iOS-only: a target dep in Cargo.toml, registered in `setup` behind `cfg(ios)`, with the permission in `capabilities/ios.json` (`platforms: ["iOS"]`).
      - Google uses the same google-auth plugin with `NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID`. It needs the reversed-client-ID URL scheme in `Info.plist`.
      - The iOS Google token carries a random nonce, so Supabase Google needs **Skip nonce checks** on.
    - Console setup is all **done** (Dec 2026), all in GCP project `raahe-hidayat-prod`:
      - Web client `560164486365-11p32rssthuprpe0asebbno4q56ag3f5` (`NEXT_PUBLIC_GOOGLE_CLIENT_ID`).
      - Android clients for the upload key and the Play key (`com.prayer.madni`).
      - iOS client `560164486365-11gtnrirqbu1ko8r0ga9nm88a59ljbhc` (`com.prayer.raahe`).
      - Supabase Google Client IDs = web + iOS. Supabase Apple Client IDs = `com.prayer.raahe.service,com.prayer.raahe`.
      - Sign In with Apple is enabled on the App ID.
      - Team `R8953SWC87`, App Store ID `6758713059`.
    - The iOS entitlements (both files) carry `com.apple.developer.applesignin`. Signing is Automatic.
    - The Apple OAuth secret (web flow) expires every 6 months.
  - New accounts have `fullName: ""` → `/myProfile` shows `CompleteProfile` first. Phone-only accounts have no email: identify users by `id` (delete and PATCH accept it).
  - Old app versions still call `/api/auth/register` and `/api/auth/login` `{ email, password }`; keep both working.

## Push notifications
- The device subscribes on every launch (`PushNotificationContext`) to the broadcast topics (`events_programs`, `weekly_rewards`, `notices`, `job_portal`) plus `masjid_<id>` for the selected masjid, via `POST /api/push/topics`.
- Routes that send a push: `api-notice`, `api-rewards`, `api-jamatTimes` (→ `masjid_<id>`), `api-job-lists`, `admin/events/[slug]`, `committee-events`.
- On device, only the `@choochmeque` fork is registered in `src-tauri/src/lib.rs`. The official `tauri-plugin-notification` was removed because it clashed with the fork. `@tauri-apps/plugin-notification` is still in `package.json`, but don't use it.
- Admin create/update routes call `sendTopicPush`. It's wrapped in `safely()` so a push failure never blocks the write. Keep that guarantee.
- iOS tokens are raw APNs and get exchanged for FCM tokens server-side (`lib/push.js`). Env: `FIREBASE_SERVICE_ACCOUNT_JSON`, `FIREBASE_IOS_BUNDLE_ID`, `PUSH_APNS_SANDBOX`.

## OTA frontend updates (no store release)
`tauri-plugin-hot-update` (pinned `=0.1.1`, registered **first** in `src-tauri/src/lib.rs`, which also wraps `context.assets`) serves a downloaded frontend bundle instead of the one compiled into the binary.
- **Lookup is per file:** a file missing from the OTA bundle comes from the binary. So the bundle deliberately leaves out `quran-pdfs/`, `pdfjs/`, `exam/` and `*.pdf` (`scripts/ota-lib.js`). To change one of those, ship it under a **new file name** inside the bundle, or do a store release. A `pdfjs-dist` upgrade means a store release.
- **Client:** `src/components/OtaUpdater.client.jsx` calls `notify_app_ready` on mount, which commits the bundle. It then calls `download` on launch and on resume (at most every 30 min). A new bundle applies on the **next cold launch**. A bundle that never acks is rolled back on the following launch, falling back to the last good bundle or to the binary.
- **Publish:** `npm run ota:publish` builds, strips the excluded assets, signs with minisign and uploads to R2 (archive first, manifest last). The signing key is `~/.raahe-ota/hot-update.key`, with its password in `~/.raahe-ota/key-password`, and **neither is in the repo**: back up both. Losing it means OTA stops until a store release ships a new pubkey (`tauri.conf.json` → `plugins.hot-update.pubkeys`).
- **The manifest URL is baked into the store build:** `https://raahehidayat.vercel.app/api/ota/manifest.json`. That route (`src/app/api/ota/[file]`) 302s to `OTA_BASE_URL` (a Vercel env var). Never remove the route.
- **Versions:** an OTA version is the patch after max(store version, last OTA), for example 9.1.0 → 9.1.1, 9.1.2. Its `min-shell` is the pinned `MIN_SHELL` in `scripts/ota-publish.js` (9.2.0). Raise it when the frontend needs a new native plugin or permission without a fallback, so a bundle never reaches an older binary that lacks it. **A store release must use a version above the last OTA (bump the minor).** `build:tauri` fails otherwise, because the old OTA bundle would keep overriding the new binary's frontend.
- **What OTA can change:** UI, text, styling, page logic and fixes. Store release only: new plugins or permissions, Rust, icons, splash, app name, and anything that changes what the app is (Apple DPLA §3.3.1(B)).

## Offline behaviour
- `apiClient` caches every successful GET in localStorage (`api_cache:<url>`, ≤1 MB per response). On a network failure it returns the cached copy with `response.fromCache = true`. With no cached copy, the error message becomes "No internet connection…". GETs time out after 20 s. Self-check: `node scripts/check-api-cache.mjs`.
- Raw `fetch`/`axios` calls bypass this cache. Use `apiClient` for API GETs.
- `OfflineBanner` (root layout): bottom-center pill "Please turn on your internet" when offline, only on the pages in its `SHOW_ON` list (jamat-times, rewards, local-stores, jobPortal, events, committee, masjidLists, notice). `apiClient` itself shows no toast. `AppInitializer` force-refetches every context on the `online` event. Every context's `fetchAll` accepts `{ force: true }`.
- Prayer times are computed on-device (`src/lib/prayerTimes.js`, `adhan`), so they work offline for any lat/lon. City names come from the bundled `public/india-cities.json` (7k GeoNames towns with 1000+ people, ~280 KB) via `src/lib/indiaCities.js`: `placeName` (GPS → name) and `searchCities` (falls back to Nominatim online when there are under 3 local hits). Regenerate with `scripts/build-india-cities.js`; self-check: `node scripts/check-india-cities.mjs`.

## Media → Cloudflare R2 (prepared, not live)
Media still comes from Supabase Storage. `scripts/migrate-media-to-r2.js` lists the buckets (dry run) and, with `--apply`, copies them to `R2_MEDIA_BUCKET` under `<bucket>/<path>`. Switching over is still to do: rewrite the stored Supabase URLs to `R2_MEDIA_PUBLIC_URL/<bucket>/<path>`, move the 3 upload routes to R2, and keep the Supabase copies for a few weeks.

## Versioning / forced updates
- The source of truth is `src-tauri/tauri.conf.json` `version` and `bundle.android.versionCode`. Bump both for a store release.
- `scripts/sync-version.js` writes `NEXT_PUBLIC_APP_VERSION` into `.env.production.local`. `set-android-identifier.js` copies the version into `public/app-config.json` `current_version`.
- `UpdateBanner.client.jsx` always fetches `https://raahehidayat.vercel.app/app-config.json` (no-cache in `vercel.json`) and compares `min_version_*` / `latest_version_*`. The optional "update available" banner only shows when `android_update_banner` / `ios_update_banner` is `true`. Dismissals are stored per version in localStorage (`update_banner_dismissed_*`). **Deploy to Vercel to change mandatory-update behaviour**, no app release needed.

## Env (`.env`, see `.env.example`)
`DATABASE_URL` (Supabase transaction pooler :6543, pgbouncer), `DATABASE_DIRECT_URL` (:5432, migrations), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_FIREBASE_*` (+`_VAPID_KEY`), `FIREBASE_SERVICE_ACCOUNT_JSON`, `PRISMA_CONNECTION_LIMIT`, `PRISMA_POOL_TIMEOUT`. Connection-limit troubleshooting: `SUPABASE_CONNECTION_DEBUG.md`.

## Gotchas
- `npm run build` runs `prisma migrate` against the real DB. Schema changes need a committed migration in `prisma/migrations/`. Don't edit applied migrations.
- Server imports use long relative paths to the root `lib/` (`../../../../lib/prisma`). Count the `../`s against the route depth.
- PDF dead code: `PdfProxyContext`, the `QuranContext`/`KanzulContext` prefetches (only `AppInitializer` calls them, and no page reads the result), and the `kanzul_imaan_pdf` localStorage branch in `openKanzul`, which is read but never written.
- `public/quran-pdfs/` is large and gitignored. Delete a file there to force `build:tauri` to re-download it, for example after replacing a PDF in Supabase.
- `admin/job-seekers/[id]` `generateStaticParams` queries **Prisma directly** first, then falls back to the API and then `__placeholder`. Its API fallback hits `/api/admin/job-seekers`, which doesn't exist, so in practice it's Prisma or the placeholder. The other `[id]` pages only use the API.
- `src/app/local-stores/page.js.bak`, `x-archive/`, `ipa_output/`, `query_events.js`, `test-toggle.js` and `out/` are leftovers or artifacts, not live code.
- Don't commit or print secrets. Signing material (`*.jks`, `keystore.properties`, `key-creds-new.txt`, `*.pem`) and `.env*` must stay out of diffs.
- Other docs: `MOBILE_SETUP.md`, `COMMANDS.md`, `IOS_QIBLA_FIX.md` (compass permission), `eventPlan.md` (event builder design).
