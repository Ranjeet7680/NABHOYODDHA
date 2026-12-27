#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function check(label, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}${detail ? ` (${detail})` : ''}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function readJson(relPath) {
  return JSON.parse(readFileSync(path.join(root, relPath), 'utf8'));
}

function readText(relPath) {
  return readFileSync(path.join(root, relPath), 'utf8');
}

// 1. Reference PDFs & official assets preserved
check('Reference Pilot Handbook preserved', existsSync(path.join(root, 'reference/Nabhoyoddha_Pilot_Handbook.pdf')));
check('Reference World Map preserved', existsSync(path.join(root, 'reference/Nabhoyoddha_World_Map.pdf')));
check('Official logo asset preserved', existsSync(path.join(root, 'src/assets/logo-nabhoyoddha.jpg')));
check('Official concept artwork preserved', existsSync(path.join(root, 'src/assets/art-river-valley.jpg')) && existsSync(path.join(root, 'src/assets/art-sunset-coast.jpg')));

// 2. World data & route geometry verification
const worldData = readJson('data/world-data.json');
const wpMap = Object.fromEntries(worldData.waypoints.map((w) => [w.id, w]));
check('All 12 waypoints present', worldData.waypoints.length === 12);

for (const route of worldData.routes) {
  let totalKm = 0;
  for (let i = 0; i < route.sequence.length - 1; i += 1) {
    const a = wpMap[route.sequence[i]];
    const b = wpMap[route.sequence[i + 1]];
    totalKm += Math.hypot(b.xKm - a.xKm, b.zKm - a.zKm);
  }
  const diff = Math.abs(totalKm - route.distanceKm);
  check(`Route "${route.name}" distance matches handbook`, diff < 0.15, `${totalKm.toFixed(2)} km vs ${route.distanceKm} km`);
}

// Check First Circuit leg bearings & distances (Handbook p.04)
const bearingDeg = (a, b) => {
  const dx = b.xKm - a.xKm;
  const dz = b.zKm - a.zKm;
  return ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
};
const leg12 = Math.hypot(wpMap['02'].xKm - wpMap['01'].xKm, wpMap['02'].zKm - wpMap['01'].zKm);
const brg12 = bearingDeg(wpMap['01'], wpMap['02']);
const leg23 = Math.hypot(wpMap['03'].xKm - wpMap['02'].xKm, wpMap['03'].zKm - wpMap['02'].zKm);
const brg23 = bearingDeg(wpMap['02'], wpMap['03']);
const leg31 = Math.hypot(wpMap['01'].xKm - wpMap['03'].xKm, wpMap['01'].zKm - wpMap['03'].zKm);
const brg31 = bearingDeg(wpMap['03'], wpMap['01']);

check('First Circuit leg 01->02 (090° / 8.5 km)', Math.abs(leg12 - 8.5) < 0.1 && Math.abs(brg12 - 90) < 1, `${brg12.toFixed(1)}° / ${leg12.toFixed(2)} km`);
check('First Circuit leg 02->03 (053° / 10.9 km)', Math.abs(leg23 - 10.9) < 0.1 && Math.abs(brg23 - 53) < 1, `${brg23.toFixed(1)}° / ${leg23.toFixed(2)} km`);
check('First Circuit leg 03->01 (249° / 18.4 km)', Math.abs(leg31 - 18.4) < 0.1 && Math.abs(brg31 - 249) < 1, `${brg31.toFixed(1)}° / ${leg31.toFixed(2)} km`);

// 3. Required architecture, Firebase, PWA & Page modules
const requiredFiles = [
  'package.json',
  'vercel.json',
  'firebase.json',
  'firestore.rules',
  '.env.example',
  'README.md',
  'index.html',
  'public/manifest.webmanifest',
  'public/sw.js',
  'src/main.tsx',
  'src/App.tsx',
  'src/routes/AppRouter.tsx',
  'src/store/useGameStore.ts',
  'src/services/firebase.ts',
  'src/services/authService.ts',
  'src/services/playerService.ts',
  'src/services/analyticsService.ts',
  'src/data/worldData.ts',
  'src/data/gameCatalog.ts',
  'src/world/TerrainHeight.ts',
  'src/world/NilaCoastWorld.ts',
  'src/world/OceanShader.ts',
  'src/world/VolumetricClouds.ts',
  'src/world/VayuJet.ts',
  'src/world/Landmarks.ts',
  'src/physics/FlightModel.ts',
  'src/systems/CameraRig.ts',
  'src/systems/PostPipeline.ts',
  'src/systems/AudioSystem.ts',
  'src/core/InputController.ts',
  'src/game/NabhoyoddhaEngine.ts',
  'src/ui/FlightHud.tsx',
  'src/ui/MiniMap.tsx',
  'src/ui/TouchControls.tsx',
  'src/pages/Splash/SplashPage.tsx',
  'src/pages/Loading/LoadingPage.tsx',
  'src/pages/Login/LoginPage.tsx',
  'src/pages/Register/RegisterPage.tsx',
  'src/pages/ForgotPassword/ForgotPasswordPages.tsx',
  'src/pages/VerifyEmail/VerifyEmailPages.tsx',
  'src/pages/Hangar/HangarPage.tsx',
  'src/pages/Missions/MissionsPage.tsx',
  'src/pages/Missions/BriefingPage.tsx',
  'src/pages/Aircraft/AircraftPage.tsx',
  'src/pages/WorldMap/WorldMapPage.tsx',
  'src/pages/Training/TrainingPage.tsx',
  'src/pages/Gameplay/GameplayPage.tsx',
  'src/pages/Profile/ProfilePage.tsx',
  'src/pages/Achievements/AchievementsPage.tsx',
  'src/pages/FlightLog/FlightLogPage.tsx',
  'src/pages/Settings/SettingsPage.tsx',
  'src/pages/Results/ResultsPages.tsx',
  'src/pages/Help/HelpAndSystemPages.tsx',
];

for (const file of requiredFiles) {
  check(`Module exists: ${file}`, existsSync(path.join(root, file)));
}

// 4. Verify all 7 modes, 8 cameras, 11 upgrades, 30 achievements, 8 training lessons
const wd = readText('src/data/worldData.ts');
for (const modeId of ['free-flight', 'canyon-run', 'time-trial', 'stunt-mode', 'formation-flight', 'graphics-evolution', 'cinematic-mode']) {
  check(`Game mode registered: ${modeId}`, wd.includes(`'${modeId}'`));
}
for (const camId of ['chase', 'cockpit', 'side-tracking', 'wing-mount', 'front-view', 'fly-by', 'free-orbit', 'cinematic-auto']) {
  check(`Camera system registered: ${camId}`, wd.includes(`'${camId}'`));
}
const upgradeMatches = wd.match(/startSec:\s*\d+/g) ?? [];
check('All 11 progressive graphics upgrades registered', upgradeMatches.length === 11, `${upgradeMatches.length}/11`);

const cat = readText('src/data/gameCatalog.ts');
const achCount = (cat.match(/xpReward:\s*\d+/g) ?? []).length;
check('At least 30 achievements & lessons registered', achCount >= 38, `${achCount} entries`);

// 5. Deployment configs
const vercel = readJson('vercel.json');
check('Vercel config specifies Vite output & SPA rewrites', vercel.outputDirectory === 'dist' && Array.isArray(vercel.rewrites));
const fb = readJson('firebase.json');
check('Firebase config specifies dist hosting & isolated rules', fb.hosting?.public === 'dist' && fb.firestore?.rules === 'firestore.rules');
const rulesText = readText('firestore.rules');
check('Firestore rules isolated under /games/nabhoyoddha', rulesText.includes('games/nabhoyoddha/players'));

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
