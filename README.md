<p align="center">
  <img src="media/readme-header.png" alt="NABHOYODDHA | नभोयोद्धा — SKYROOT Gaming Technology" width="100%" />
</p>

<h1 align="center">NABHOYODDHA | नभोयोद्धा</h1>

<p align="center">
  <b>"Rise Beyond The Sky"</b> — A cross-platform 3D arcade fighter jet simulator set across the 48 × 48 km Nila Coast.<br />
  <b>Studio:</b> SKYROOT Gaming Technology &nbsp;·&nbsp; <b>Designed &amp; Developed by:</b> Ranjeet Kumar
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-071321?logo=react&logoColor=82DCDE" alt="React 19" />
  <img src="https://img.shields.io/badge/Three.js-WebGL_2_%2B_GLSL-071321?logo=threedotjs&logoColor=FFB341" alt="Three.js WebGL 2" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-071321?logo=typescript&logoColor=82DCDE" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Firebase-Auth_%2B_Firestore-071321?logo=firebase&logoColor=FFB341" alt="Firebase" />
  <img src="https://img.shields.io/badge/PWA-Installable-071321?logo=pwa&logoColor=36D399" alt="PWA" />
  <img src="https://img.shields.io/badge/Verify-84%2F84_Checks_Pass-36D399" alt="84/84 Checks Pass" />
</p>

---

## Live Rendered Proof (WebGL 2 + Hardware GPU)

| Desktop Active Flight (First Circuit) | 55-Second Graphics Evolution (11/11 Active) |
| :---: | :---: |
| ![Desktop Active Flight](media/gameplay-desktop.png) | ![55s Graphics Evolution](media/gameplay-evolution.png) |

| Mobile Touch Flight Deck (`390×844`) | Concept Artwork — Vayu Jet & Nila Coast |
| :---: | :---: |
| <img src="media/gameplay-mobile.png" width="260" alt="Mobile Touch Controls" /> | <img src="src/assets/art-river-valley.jpg" width="460" alt="Vayu Jet Concept Art" /> |

### Verified Automated Checks
- **`node data/verify.mjs`:** **84 passed, 0 failed** (12 handbook waypoints, exact route leg geometry `37.8 km` / `58.9 km` / `80.6 km`, all 7 modes, 8 cameras, 11 graphics upgrades, 30 achievements, 8 training lessons, Firebase & Vercel configs, preserved reference PDFs).
- **`npx tsc --noEmit` & `npm run build`:** **0 TypeScript errors**, production bundle built in **1.76s** with route-based lazy loading & vendor chunk splitting.
- **`npx playwright test tests/visual.spec.ts`:** **2 passed** (`desktop-chrome` & `mobile-chrome` full flow: `Splash → Login → Guest Mode → Hangar → World Map → Aircraft → Settings → 3D Flight → Pause`, **0 console errors, 0 page errors**).
- **Hardware-GPU Canvas Inspector (`scripts/inspect-threejs-canvas.mjs`):** **PASS** on desktop active-play, desktop 55s evolution, and mobile active-play (`budget=ok`, `entropy=5.63–6.06`, `contrast=158–173.4`).

---

## Core Architecture & Features

- **48 × 48 km Nila Coast World:** Exact 12-sector coordinate system (`01 Vayu Field` through `12 Surya Cliffs`), procedural FBM ridged mountain ridges (`Hima Peak`), winding river valley (`Rudra Bend`, animated `Jal Falls`), coastal `Maya City` skyline & animated traffic, twin-span `Setu Bridge`, `Deep Beacon` lighthouse, and `Tara Isles` reefs.
- **Custom GLSL Shaders & Post-Processing:** Multi-octave ocean wave spectrum & shoreline surf foam, volumetric clouds with interior cloud softening, wingtip/overwing condensation vapor, and `HalfFloatType` `EffectComposer` with selective HDR bloom, radial crepuscular God Rays, and horizontal anamorphic lens streaks.
- **All 7 Game Modes:**
  1. **Free Flight** (`01 → 02 → 03 → 01`)
  2. **Canyon Run** (`01 → 07 → 08 → 09 → 10 → 11`)
  3. **Time Trial** (`03 → 12 → 04 → 05 → 06 → 01`, +5s penalty per missed intermediate gate)
  4. **Stunt Mode** (Varna Bay 3-star Roll, Loop, and Level Pass display)
  5. **Formation Flight** (Hold cyan slot behind Lead & Wing jets for 30 continuous seconds)
  6. **Graphics Evolution** (Uninterrupted 55-second flight unlocking 11 progressive upgrades every 5 seconds + `G` Basic vs Ultra comparison)
  7. **Cinematic Mode** (Autopilot + 8 cameras, slow-motion, 16:9 / 9:16 framing, dynamic weather/lighting, PNG screenshot capture)
- **All 8 Camera Systems (`C`):** Chase · Cockpit · Side Tracking · Wing Mount · Front View · Fly-by · Free Orbit · Cinematic Auto.
- **Complete Cross-Platform Controls:** Custom remappable Keyboard + Mouse orbit, multi-touch virtual joystick/throttle/boost/yaw (with left-handed mode, size/opacity, and optional gyroscope tilt), and Gamepad API with right-stick orbit & dual-rumble.
- **Full Aviation Ecosystem:** Animated GSAP Splash & Loading screens, Firebase Auth (Email/Password, Google, Email Verification, Password Reset) + offline Guest Mode with explicit import prompt, 3D Hangar, 6-Livery Aircraft Inspection, Interactive World Map, 8-Lesson Bilingual Training Academy (EN/HI), 30 Achievements, Flight Log, 10-Category Settings, Help Center (with embedded Pilot Handbook & World Map PDF viewers), and installable PWA.

---

## Local Setup

```bash
npm install
cp .env.example .env.local   # Add your Firebase Web App config
npm run dev
```

Run verification suite:

```bash
node data/verify.mjs
npx tsc --noEmit
npm run build
npm run verify:visual
```

---

## Firebase Configuration & Shared-Project Safety

1. **Client Config:** Credentials are loaded via `import.meta.env` from `.env.local` (ignored by `.gitignore`). Never commit `.env.local` or include Admin SDK keys in frontend code.
2. **Isolated Firestore Namespace:** All Nabhoyoddha data is scoped strictly under:
   - `games/nabhoyoddha/players/{uid}`
   - `games/nabhoyoddha/players/{uid}/settings/{general|graphics|controls}`
   - `games/nabhoyoddha/players/{uid}/flights/{flightId}`
   - `games/nabhoyoddha/players/{uid}/achievements/{achievementId}`
   - `games/nabhoyoddha/players/{uid}/progress/{missionId}`
3. **Firestore Rules (`firestore.rules`):** Prepared separately for review. Because `student-placement-system-e4845` hosts another application, **merge only the `/games/nabhoyoddha/...` match blocks and helpers** into your existing deployed ruleset rather than overwriting existing rules.
4. **Authorized Domains:** Add `localhost`, `127.0.0.1`, and your production domain under **Firebase Console → Authentication → Settings → Authorized domains** for Google Sign-In.
5. **Emulator Suite:**
   ```bash
   npx firebase emulators:start --only auth,firestore
   # Set VITE_USE_FIREBASE_EMULATORS=true in .env.local
   ```

---

## Deployment

### Vercel
```bash
npx vercel --prod
```
Configured via `vercel.json` (`dist/` output + SPA rewrites). Add all `VITE_FIREBASE_*` keys in Vercel Environment Variables.

### Firebase Hosting
```bash
npm run build
npx firebase deploy --only hosting
```
Configured via `firebase.json` (`public: "dist"` + SPA rewrites).

---

## Preserved Reference Assets
- `reference/Nabhoyoddha_Pilot_Handbook.pdf`
- `reference/Nabhoyoddha_World_Map.pdf`
- `src/assets/logo-nabhoyoddha.jpg`, `src/assets/art-river-valley.jpg`, `src/assets/art-sunset-coast.jpg`
