import { existsSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';

const androidPublicDir = path.resolve(process.cwd(), 'android/app/src/main/assets/public');

if (!existsSync(androidPublicDir)) {
  console.log('android/app/src/main/assets/public not found — skipping slim step.');
  process.exit(0);
}

// Large static reference docs & full trailer music live on Vercel CDN for online fallback,
// keeping the offline Capacitor APK compact without touching web dist/ or public/.
const trimTargets = [
  'docs/Nabhoyoddha_Pilot_Handbook.pdf',
  'docs/Nabhoyoddha_World_Map.pdf',
  'assets/audio/NABHOYODDHA.mp3',
  'assets/art-sunset-coast.jpg',
  'assets/art-river-valley.jpg',
];

let savedBytes = 0;
for (const rel of trimTargets) {
  const full = path.join(androidPublicDir, rel);
  if (existsSync(full)) {
    const size = statSync(full).size;
    rmSync(full, { force: true });
    savedBytes += size;
    console.log(`Trimmed Android asset: ${rel} (${(size / (1024 * 1024)).toFixed(2)} MB)`);
  }
}

console.log(`Android asset slimming complete. Saved ${(savedBytes / (1024 * 1024)).toFixed(2)} MB.`);
