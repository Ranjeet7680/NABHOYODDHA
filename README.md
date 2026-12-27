<p align="center">
  <img src="media/readme-header.png" alt="NABHOYODDHA | नभोयोद्धा — SKYROOT Gaming Technology" width="100%" />
</p>

<h1 align="center">NABHOYODDHA &nbsp;|&nbsp; नभोयोद्धा</h1>

<p align="center">
  <b>"Rise Beyond The Sky"</b> — Cross-platform 3D arcade fighter jet simulator set across the 48 × 48 km Nila Coast.<br />
  <b>Studio:</b> SKYROOT Gaming Technology &nbsp;·&nbsp; <b>Designed &amp; Developed by:</b> Ranjeet Kumar
</p>

<p align="center">
  <a href="https://nabhoyoddha.vercel.app"><b>Live Web App (Vercel)</b></a> &nbsp;·&nbsp;
  <a href="https://github.com/Ranjeet7680/NABHOYODDHA/releases/latest"><b>Download Android APK (v1.0.0)</b></a> &nbsp;·&nbsp;
  <a href="#live-rendered-proof">Live Proof</a> &nbsp;·&nbsp;
  <a href="#game-modes--flight-systems">Game Modes</a> &nbsp;·&nbsp;
  <a href="#android--gma-next-gen-sdk">Android + AdMob</a> &nbsp;·&nbsp;
  <a href="#firebase-architecture--shared-project-safety">Firebase Setup</a> &nbsp;·&nbsp;
  <a href="#deployment">Deployment</a>
</p>

<p align="center">
  <a href="https://github.com/Ranjeet7680/NABHOYODDHA/releases/download/v1.0.0/Nabhoyoddha-v1.0.0-debug.apk"><img src="https://img.shields.io/badge/Download_APK-v1.0.0-36D399?style=for-the-badge&logo=android&logoColor=071321" alt="Download Android APK v1.0.0" /></a>
  <img src="https://img.shields.io/badge/React-19-071321?style=for-the-badge&logo=react&logoColor=82DCDE" alt="React 19" />
  <img src="https://img.shields.io/badge/Three.js-WebGL_2_%2B_GLSL-071321?style=for-the-badge&logo=threedotjs&logoColor=FFB341" alt="Three.js WebGL 2" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-071321?style=for-the-badge&logo=typescript&logoColor=82DCDE" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Capacitor-Android_Native-071321?style=for-the-badge&logo=android&logoColor=36D399" alt="Capacitor Android" />
  <img src="https://img.shields.io/badge/GMA_Next--Gen_SDK-1.7.0-071321?style=for-the-badge&logo=googleadmob&logoColor=FFB341" alt="GMA Next-Gen SDK 1.7.0" />
  <img src="https://img.shields.io/badge/Firebase-Auth_%2B_Firestore-071321?style=for-the-badge&logo=firebase&logoColor=FFB341" alt="Firebase" />
  <img src="https://img.shields.io/badge/PWA-Installable-071321?style=for-the-badge&logo=pwa&logoColor=82DCDE" alt="PWA" />
  <img src="https://img.shields.io/badge/Verify-84%2F84_Checks_Pass-36D399?style=for-the-badge" alt="84/84 Checks Pass" />
</p>

---

## Live Rendered Proof

| Desktop Active Flight (First Circuit) | 55-Second Graphics Evolution (11/11 Active) |
| :---: | :---: |
| ![Desktop Active Flight](media/gameplay-desktop.png) | ![55s Graphics Evolution](media/gameplay-evolution.png) |

| Mobile Touch Flight Deck (`390 × 844`) | Concept Artwork — Vayu Jet & Nila Coast |
| :---: | :---: |
| <img src="media/gameplay-mobile.png" width="260" alt="Mobile Touch Controls" /> | <img src="src/assets/art-river-valley.jpg" width="460" alt="Vayu Jet Concept Art" /> |

### Verified Build & Test Matrix

| Check | Scope | Result |
| --- | --- | --- |
| `node data/verify.mjs` | 12 waypoints, handbook routes (`37.8 / 58.9 / 80.6 km`), 7 modes, 8 cameras, 11 upgrades, 30 achievements, 8 lessons, Firebase & Vercel configs | **84 passed, 0 failed** |
| `npx tsc --noEmit` | Strict TypeScript typechecking across web app & Capacitor services | **0 errors** |
| `npm run build` | Vite 8 production build (`three-vendor`, `firebase-vendor`, `react-vendor`, `motion-vendor` chunks, `sourcemap: false`) | **Clean production bundle** |
| `npx playwright test tests/visual.spec.ts` | End-to-end `desktop-chrome` & `mobile-chrome`: Splash → Login → Guest Mode → Hangar → World Map → Aircraft → Settings → 3D Flight | **2 passed (0 failures)** |
| `.\gradlew.bat assembleDebug assembleRelease` | Capacitor Android Kotlin compilation (`MainActivity.kt`, `NabhoyoddhaAdsPlugin.kt`), GMA Next-Gen SDK `1.7.0`, R8 release minification, vital lint | **BUILD SUCCESSFUL** (`app-debug.apk` & `app-release-unsigned.apk`) |

---

## Game Modes & Flight Systems

### 48 × 48 km Nila Coast World
12 curated sectors (`01 Vayu Field` → `12 Surya Cliffs`) spanning a procedural FBM ridged mountain range (`Hima Peak`), winding river canyon (`Rudra Bend`, animated `Jal Falls`), coastal `Maya City` skyline with traffic, twin-span `Setu Bridge`, `Deep Beacon` lighthouse, and `Tara Isles` reefs.

### 7 Playable Game Modes

| Mode | Route / Objective | Key Gameplay Features |
| --- | --- | --- |
| **Free Flight** | `01 → 02 → 03 → 01` | Open-world exploration, departure picker, dynamic weather & day/night cycle |
| **Canyon Run** | `01 → 07 → 08 → 09 → 10 → 11` | Precision mountain valley gates with terrain collision warnings |
| **Time Trial** | `03 → 12 → 04 → 05 → 06 → 01` | Checkpoint timer, personal best tracking, `+5s` penalty per missed intermediate gate |
| **Stunt Mode** | Varna Bay Arena | 3-star aerobatic display with barrel rolls, vertical loops, and combo multipliers |
| **Formation Flight** | Coastal Lead & Wing Escort | Hold formation inside the cyan slot for 30 continuous seconds |
| **Graphics Evolution** | Uninterrupted 55s Circuit | Cumulative visual unlocks every 5s (`00s–55s`) + `G` Basic vs Ultra split toggle |
| **Cinematic Mode** | Autopilot Camera Studio | 8 camera rigs, slow-motion, `16:9` / `9:16` framing, weather/time sliders, PNG capture |

### 8 Camera Systems (`C`)
`Chase` · `Cockpit` · `Side Tracking` · `Wing Mount` · `Front View` · `Fly-by` · `Free Orbit` · `Cinematic Auto`

### 11 Progressive Graphics Upgrades (55-Second Timeline)

| Window | Upgrade Activated | Window | Upgrade Activated |
| --- | --- | --- | --- |
| `00–05s` | PBR aircraft materials | `30–35s` | Multi-octave ocean waves & surf foam |
| `05–10s` | Detailed ridged mountain terrain | `35–40s` | Wingtip & overwing condensation vapor |
| `10–15s` | Instanced forest vegetation | `40–45s` | Volumetric clouds with interior softening |
| `15–20s` | Afterburner & atmosphere particles | `45–50s` | Crepuscular sun rays (God Rays) |
| `20–25s` | Procedural coastal Maya City | `50–55s` | `HalfFloatType` HDR bloom & anamorphic streaks |
| `25–30s` | Water & canopy specular reflections | | |

---

## Controls & Aviation Ecosystem

- **Desktop:** Remappable Keyboard (`W/S` throttle, `A/D` roll, `Arrows` pitch, `Q/E` yaw, `Shift` boost, `C` camera, `H` HUD, `P` autopilot, `G` comparison, `Esc` pause) + Mouse camera orbit & wheel zoom.
- **Mobile & Tablet:** Multi-touch pointer-captured virtual joystick, vertical throttle slider, boost/yaw buttons, left-handed layout, adjustable size/opacity, and optional calibrated gyroscope tilt (with iOS `DeviceOrientationEvent.requestPermission()` support and adaptive mobile DPR scaling).
- **Gamepad API:** Dual analog sticks (flight + camera orbit), RT/LT throttle, LB/RB yaw, A boost, Y camera, B restart, Menu pause, and dual-rumble vibration.
- **Full Aviation Platform:** Animated Splash & asset-progress Loading screens, Firebase Auth + offline Guest Mode (with non-destructive explicit cloud import prompt), 3D Hangar, 6-Livery Aircraft Inspection, Interactive World Map, 8-Lesson Bilingual Training Academy (English / Hindi), 30 Achievements, Flight Log, 10-Category Settings, Help Center (with embedded Pilot Handbook & World Map PDF viewers), and installable PWA.

---

## Android & GMA Next-Gen SDK

NABHOYODDHA packages cleanly into an Android APK via **Capacitor** (`android/`, package `com.skyroot.nabhoyoddha`) with **Google Mobile Ads (GMA) Next-Gen SDK `1.7.0`**:

- **Async Background Initialization:** [`MainActivity.kt`](android/app/src/main/java/com/skyroot/nabhoyoddha/MainActivity.kt) registers `NabhoyoddhaAdsPlugin` and calls `MobileAds.initialize(...)` inside `CoroutineScope(SupervisorJob() + Dispatchers.IO)` using `InitializationConfig`.
- **Native Capacitor Bridge:** [`NabhoyoddhaAdsPlugin.kt`](android/app/src/main/java/com/skyroot/nabhoyoddha/NabhoyoddhaAdsPlugin.kt) and [`src/services/adsService.ts`](src/services/adsService.ts):
  - **Adaptive Banner (`AdView` + `BannerAdRequest`):** Anchored cleanly at the bottom above Android gesture/navigation bar insets on menu and results routes (`/hangar`, `/missions`, `/briefing`, `/aircraft`, `/world-map`, `/training`, `/profile`, `/achievements`, `/records`, `/settings`, `/results`) and automatically hidden during `/play` 3D flight.
  - **Preloaded Interstitial (`InterstitialAd`):** Preloads during sorties and shows with a `60_000` ms cooldown on mission completion/crash screens.
- **Native Firebase Android Integration:** [`android/build.gradle`](android/build.gradle) (`google-services:4.6.0`) and [`android/app/build.gradle`](android/app/build.gradle) (`firebase-bom:34.19.0` + `firebase-analytics`) automatically apply `com.google.gms.google-services` when your local `android/app/google-services.json` (gitignored) is present.
- **Safe Debug vs Release IDs:** Configured in [`android/app/build.gradle`](android/app/build.gradle) via `BuildConfig`:
  - `debug`: Uses Google official test Adaptive Banner & Interstitial ad unit IDs so local testing never triggers invalid-traffic policy issues.
  - `release`: Uses production AdMob App ID (`strings.xml`) and live Banner/Interstitial ad unit IDs.

### Build Android APK

```bash
npm run android:sync
cd android
.\gradlew.bat assembleDebug --no-daemon      # Debug APK (test ad units + Firebase Analytics)
.\gradlew.bat assembleRelease --no-daemon    # Release APK (R8 minified, live ad units)
```

### Prebuilt APKs (GitHub Releases `v1.0.0`)

| Artifact | Size | Details | Download |
| --- | --- | --- | --- |
| `Nabhoyoddha-v1.0.0-debug.apk` | ~33.8 MB | Debug-signed with Firebase Analytics bundled; ready to install on Android 8.0+ (SDK 26+); uses Google test AdMob units | [Download Debug APK](https://github.com/Ranjeet7680/NABHOYODDHA/releases/download/v1.0.0/Nabhoyoddha-v1.0.0-debug.apk) |
| `Nabhoyoddha-v1.0.0-release-unsigned.apk` | ~24.8 MB | R8-minified release build with Firebase Analytics and live AdMob App & Unit IDs (requires signing before install/Play Store upload) | [View Release `v1.0.0`](https://github.com/Ranjeet7680/NABHOYODDHA/releases/tag/v1.0.0) |

> **Note:** Configure a Play Store upload keystore (`signingConfigs` in `android/app/build.gradle` or Android Studio **Generate Signed App Bundle / APK**) before signing `app-release-unsigned.apk` for distribution.

---

## Firebase Architecture & Shared-Project Safety

1. **Modular Client Setup (`src/services/firebase.ts`):**
   - Reads `VITE_FIREBASE_*` keys strictly via `import.meta.env` from `.env.local` (excluded from Git via `.gitignore`).
   - Supports Email/Password, Google Sign-In, Email Verification, Password Reset, `browserLocalPersistence` / `browserSessionPersistence`, and consent-gated Analytics (disabled in automated test browsers).
2. **Isolated Firestore Namespace (`games/nabhoyoddha/...`):**
   - `games/nabhoyoddha/players/{uid}`
   - `games/nabhoyoddha/players/{uid}/settings/{general|graphics|controls}`
   - `games/nabhoyoddha/players/{uid}/flights/{flightId}`
   - `games/nabhoyoddha/players/{uid}/achievements/{achievementId}`
   - `games/nabhoyoddha/players/{uid}/progress/{missionId}`
3. **Shared Project Rules Safety (`firestore.rules`):**
   > **Important:** The connected Firebase project (`student-placement-system-e4845`, configured in `.firebaserc`) also hosts another application. Never overwrite live Firestore rules directly; merge only the `/games/nabhoyoddha/...` match blocks and helpers from `firestore.rules` into your deployed ruleset.
4. **Authorized Domains (Firebase Console → Authentication → Settings):**
   - Add `localhost`, `127.0.0.1`, and `nabhoyoddha.vercel.app` (plus your Capacitor scheme host if using Web Auth flows) so Google Sign-In works in every environment.
5. **Local Emulator Suite:**
   ```bash
   npx firebase emulators:start --only auth,firestore
   # Set VITE_USE_FIREBASE_EMULATORS=true in .env.local
   ```

---

## Local Development

```bash
npm install
cp .env.example .env.local   # Add your Firebase Web App config
npm run dev
```

### Package Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server on `127.0.0.1:5188` |
| `npm run build` | TypeScript check (`tsc`) + production Vite bundle (`dist/`) |
| `npm run typecheck` | Run strict `tsc --noEmit` check |
| `npm run verify` | Run `node data/verify.mjs` (`84` structural & handbook assertions) |
| `npm run verify:visual` | Run Playwright desktop & mobile E2E suite (`tests/visual.spec.ts`) |
| `npm run inspect:canvas` | Capture WebGL 2 canvas telemetry & frame metrics |
| `npm run android:sync` | Build production web bundle and sync assets into `android/` |
| `npm run android:open` | Open the native project in Android Studio |

---

## Deployment

### Vercel (Live Web App)
- Live Alias: **https://nabhoyoddha.vercel.app**
- Configured in [`vercel.json`](vercel.json) with Vite `dist/` output, immutable asset caching, `no-cache` for `/sw.js`, SPA rewrites, and `Permissions-Policy` headers (`accelerometer`, `gyroscope`, `magnetometer`, `gamepad`, `fullscreen`).
- Add all `VITE_FIREBASE_*` keys in Vercel Environment Variables and ensure Vercel Deployment Protection settings match your desired public access policy:
  ```bash
  npx vercel --prod --yes
  ```

### Firebase Hosting
- Configured in [`firebase.json`](firebase.json) with matching cache/sensor headers and `android/**` ignored:
  ```bash
  npm run build
  npx firebase deploy --only hosting
  ```

---

## Project Structure

```text
NABHOYODDHA/
├── android/                   # Capacitor Android project + GMA Next-Gen SDK 1.7.0 Kotlin plugin
├── data/verify.mjs            # 84-point geometry, handbook, catalog & config verifier
├── media/                     # Verified gameplay & README header media
├── public/                    # PWA manifest, service worker & icons
├── reference/                 # Preserved Pilot Handbook & World Map PDFs
├── scripts/                   # WebGL canvas & visual inspection tools
├── src/
│   ├── assets/                # Official logo & concept artwork
│   ├── components/            # Auth & HUD UI components
│   ├── core/                  # Keyboard, mouse, touch & gamepad input controller
│   ├── data/                  # 48×48 km Nila Coast world data & mission/achievement catalogs
│   ├── game/                  # Three.js WebGL 2 engine (NabhoyoddhaEngine)
│   ├── pages/                 # Splash, Loading, Auth, Hangar, Map, Gameplay, Settings, Results, Help
│   ├── physics/               # Fixed-timestep flight physics
│   ├── routes/                # AppRouter + native ad route sync
│   ├── services/              # Firebase, Auth, Player, Analytics, Ads & Guest storage
│   ├── store/                 # Zustand game & session state
│   ├── systems/               # CameraRig (8 cams), PostPipeline (HDR/God Rays), AudioSystem
│   ├── ui/                    # FlightHud, MiniMap, TouchControls
│   └── world/                 # TerrainHeight, OceanShader, VolumetricClouds, VayuJet, Landmarks
├── capacitor.config.ts        # Capacitor configuration (com.skyroot.nabhoyoddha)
├── firebase.json              # Firebase Hosting, headers, rules & emulator ports
├── firestore.rules            # Isolated /games/nabhoyoddha Firestore security rules
├── vercel.json                # Vercel Vite hosting, caching & sensor headers
└── vite.config.ts             # Production chunking & build optimization
```

---

<p align="center">
  <b>NABHOYODDHA | नभोयोद्धा</b> — <b>SKYROOT Gaming Technology</b><br />
  Designed and Developed by <b>Ranjeet Kumar</b>
</p>
