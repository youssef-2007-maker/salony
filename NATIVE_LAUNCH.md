# Salony launch guide

Salony ships in two stages from **one codebase** (Expo / React Native):

1. **Now — installable web app (PWA)** on the existing Netlify + Cloudflare setup.
2. **Later — App Store and Google Play**, built from the same code with EAS Build.

Expo already compiles this code to real native iOS and Android apps (native
screens, native navigation, native keyboard). That is why we did not add
Capacitor: Capacitor would wrap the website in a web view, the opposite of the
native feel we want, and would mean maintaining a second packaging setup.

---

## Links

| Purpose | URL |
|---|---|
| App (existing users, sharing) | https://salony.youssefhamad086.workers.dev |
| Install (Instagram bio) | https://salony.youssefhamad086.workers.dev/install |
| Short install alias | https://salony.youssefhamad086.workers.dev/get |

Both use the same app, API and database. If you move to a custom domain, put it
on Cloudflare in front of the same Worker and update `WEB_ORIGINS` in
`src/navigation/linking.js`, `related_applications` in `public/manifest.json`,
`SALONY_LINK_DOMAIN` (app.config.js) and the QR code in `public/install/qr.svg`.

---

## Stage 1 — what the PWA does

- `public/manifest.json`: name, icons, standalone display, theme colours,
  install-sheet screenshots (Android shows an app-store-style install dialog).
- `public/index.html`: launch screen matching the iPhone launch images
  (`public/splash/`), branded focus states, no browser zoom/selection/outline
  artefacts, status-bar backdrop when installed on iPhone.
- `public/sw.js`: caches only the public app shell. **Never caches `/api`**
  (accounts, bookings) or `/admin`. Updates install in the background and are
  applied only while the app is in the background, so no one is reloaded
  mid-booking. Offline: cached shell + in-app offline banner, or
  `public/offline.html` if nothing is cached yet.
- `public/install/`: Instagram install page. Detects installed / Android /
  iPhone / in-app browser / desktop and shows only the steps that work there.
- `src/navigation/linking.js`: every screen has a URL. This makes Android's
  back gesture go back a screen in the installed app (instead of closing it),
  allows refresh/deep links, and becomes the deep-link map for native builds.

### What platforms allow (and don't)

- **Android (Chrome, Samsung Internet, Edge):** real "Install Salony" button
  using the browser's install prompt. Chrome decides when the prompt is
  available; if it isn't, the page shows the ⋮ menu steps instead.
- **iPhone:** no website can install itself. Safari needs Share →
  Add to Home Screen (on iOS 26: ••• → Share → Add to Home Screen, with
  "Open as Web App" on). The page shows exactly those steps.
- **Instagram's in-app browser** cannot install web apps on either platform.
  - Android: "Open in Chrome" button (standard Android intent link), with the
    ⋮ → Open in Chrome fallback.
  - iPhone: Instagram blocks every automatic way to open Safari, so the page
    shows ••• → Open in external browser, plus a Copy link button.

---

## Stage 2 — App Store and Google Play

Already in place:

- `app.config.js`: name, icons, clean splash, bundle IDs, permission texts,
  only the permissions features use (location, camera, photos), microphone
  blocked, `salony://` scheme, universal links / App Links for the web domain.
- `eas.json`: production builds point at the **same live API**
  (`https://salony.youssefhamad086.workers.dev/api`), so everyone who signs up
  on the PWA signs in to the store apps with the same account. Login is a
  bearer token stored on the device (AsyncStorage) in both, so no session
  migration is needed.
- Navigation uses the native stack on iOS/Android (real platform animations),
  the same slide directions as the PWA.
- `AlertHost`, `OfflineBanner` and the launch screen hand-off work on native
  (native builds use system alerts and the native splash screen).

### What needs your accounts (cannot be done for you)

1. **Apple Developer Program** (paid yearly) and **Google Play Console**
   (one-time fee). Store listings, privacy questionnaires and review are
   manual.
2. **Bundle ID / package name.** `com.salony.app` is a placeholder; register
   one you own and set `SALONY_IOS_BUNDLE_ID` / `SALONY_ANDROID_PACKAGE`.
3. **Expo account:** `npx eas login`, then `npx eas init` (fills the project ID).
4. **Signing:** let EAS manage iOS certificates and the Android keystore
   (`eas credentials`). Never commit them (already in `.gitignore`).
5. Fill `eas.json → submit` (Apple ID, App Store Connect app ID, team ID,
   Play service-account JSON).
6. **Privacy policy and support URLs** in `app.config.js` must be live pages
   (currently `salony.app/...`, which is not a domain you control yet).

Then:

```bash
npx eas build --platform all --profile production
npx eas submit --platform ios
npx eas submit --platform android
```

### Deep links (do once you have the bundle ID / package and signing key)

Serve these from the web domain (add them to `public/.well-known/`):

- `apple-app-site-association` (no extension, JSON): `applinks.details` with
  `"appID": "<TEAMID>.<bundle id>"` and `"paths": ["*"]`.
- `assetlinks.json`: package name + the SHA-256 of the Play signing key
  (Play Console → App integrity).

### Push notifications (later)

Add `expo-notifications`, request permission after a first booking (not on
launch), store the Expo push token per user via a new `/me/push-token`
endpoint, and send reminders from the backend. The Profile screen's
notification switches are placeholders until then.

---

## Device testing checklist

Run on real phones before announcing (not possible from the build machine):

| Where | Check |
|---|---|
| iPhone Safari | Sign in (password autofill), no zoom on field tap, focus ring is maroon, install steps match what you see |
| iPhone, Instagram bio link | Install page shows "Open in external browser" steps; Copy link works |
| Installed on iPhone | Opens full screen with the S launch screen, status bar readable, swipe from left edge goes back |
| Android Chrome | "Install Salony" button appears, installs, opens full screen |
| Android, Instagram bio link | "Open in Chrome" opens Chrome on the install page |
| Installed on Android | System back goes back a screen; on Home it leaves the app |
| Both, installed | Airplane mode → offline banner; reconnect → it disappears; book an appointment end to end |
| After a new deploy | Background the app, reopen: new version loads, no reload mid-booking |
