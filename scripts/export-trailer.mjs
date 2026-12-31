import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

function parseArgs(argv) {
  const args = {
    width: 3840,
    height: 2160,
    fps: 60,
    duration: 243.6135,
    startSec: 0,
    out: path.resolve('artifacts/NABHOYODDHA_Official_Gameplay_Trailer.mp4'),
    port: 4199,
    url: '',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--width' && v) args.width = Number(v);
    if (k === '--height' && v) args.height = Number(v);
    if (k === '--fps' && v) args.fps = Number(v);
    if (k === '--duration' && v) args.duration = Number(v);
    if (k === '--start' && v) args.startSec = Number(v);
    if (k === '--out' && v) args.out = path.resolve(v);
    if (k === '--port' && v) args.port = Number(v);
    if (k === '--url' && v) args.url = v;
  }
  return args;
}

function runCommand(cmd, cmdArgs) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, cmdArgs, { stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${cmd} exited ${code}: ${stderr || stdout}`));
    });
  });
}

async function waitForServer(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const audioPath = path.resolve('public/assets/audio/NABHOYODDHA.mp3');
  if (!fs.existsSync(audioPath)) {
    throw new Error(`Missing master audio file: ${audioPath}`);
  }
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });

  let serverProc = null;
  let baseUrl = opts.url;
  if (!baseUrl) {
    if (!fs.existsSync(path.resolve('dist/index.html'))) {
      console.log('Building production bundle (dist/) first...');
      await runCommand(process.platform === 'win32' ? 'cmd.exe' : 'npm',
        process.platform === 'win32' ? ['/c', 'npm', 'run', 'build'] : ['run', 'build']);
    }
    baseUrl = `http://127.0.0.1:${opts.port}`;
    serverProc = spawn(
      process.execPath,
      [
        path.resolve('node_modules/vite/bin/vite.js'),
        'preview',
        '--host',
        '127.0.0.1',
        '--port',
        String(opts.port),
        '--strictPort',
      ],
      { stdio: 'ignore', shell: false },
    );
    await waitForServer(baseUrl);
  }

  const totalFrames = Math.ceil(opts.duration * opts.fps);
  const startFrame = Math.floor(opts.startSec * opts.fps);
  const targetUrl = `${baseUrl}/trailer?export=1&width=${opts.width}&height=${opts.height}&fps=${opts.fps}`;

  console.log(
    `Starting deterministic export: ${opts.width}x${opts.height} @ ${opts.fps}fps | ${totalFrames} frames | out=${opts.out}`,
  );

  console.log('Preview server ready at', baseUrl, '— launching headless Chrome...');
  const launchOpts = {
    headless: true,
    channel: 'chrome',
    args: [
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      `--window-size=${opts.width},${opts.height}`,
    ],
  };
  let browser;
  try {
    browser = await chromium.launch(launchOpts);
  } catch {
    browser = await chromium.launch({ ...launchOpts, channel: 'msedge' });
  }

  const page = await browser.newPage({
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: 1,
  });

  await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
  console.log('Page loaded, waiting for __TRAILER_EXPORT__ hook...');
  await page.waitForFunction(() => Boolean(window.__TRAILER_EXPORT__), null, { timeout: 45000 });
  console.log('Trailer hook ready, starting frame capture...');

  const videoCodecArgs = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16'];

  const ffmpegArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(opts.fps),
    '-i', '-',
    '-ss', String(opts.startSec),
    '-i', audioPath,
    '-map', '0:v:0',
    '-map', '1:a:0',
    ...videoCodecArgs,
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '320k',
    '-t', String(opts.duration),
    '-movflags', '+faststart',
    opts.out,
  ];

  const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'], shell: false });
  let ffErr = '';
  let ffDead = false;
  ffmpeg.stderr.on('data', (d) => {
    ffErr += d.toString();
  });
  ffmpeg.stdin.on('error', () => {
    ffDead = true;
  });

  const ffExit = new Promise((resolve, reject) => {
    ffmpeg.on('error', reject);
    ffmpeg.on('close', (code) => {
      ffDead = true;
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}:\n${ffErr.slice(-1500)}`));
    });
  });

  const t0 = Date.now();
  try {
    for (let f = 0; f < totalFrames; f += 1) {
      if (ffDead) break;
      const frameIdx = startFrame + f;
      await page.evaluate(
        ({ idx, fps, width, height }) =>
          new Promise((resolve) => {
            window.__TRAILER_EXPORT__.seekAndRenderFrame(idx, fps, width, height);
            requestAnimationFrame(() => resolve());
          }),
        { idx: frameIdx, fps: opts.fps, width: opts.width, height: opts.height },
      );

      const jpg = await page.screenshot({ type: 'jpeg', quality: 96 });
      const ok = ffmpeg.stdin.write(jpg);
      if (!ok) {
        await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
      }

      if (f === 0 || (f + 1) % opts.fps === 0 || f + 1 === totalFrames) {
        const elapsedSec = (Date.now() - t0) / 1000;
        const pct = (((f + 1) / totalFrames) * 100).toFixed(1);
        const rate = (f + 1) / Math.max(0.1, elapsedSec);
        const etaMin = ((totalFrames - f - 1) / Math.max(0.1, rate) / 60).toFixed(1);
        console.log(`Rendered ${f + 1}/${totalFrames} (${pct}%) · ${rate.toFixed(2)} fps · ETA ${etaMin} min`);
      }
    }
  } finally {
    ffmpeg.stdin.end();
    await ffExit;
    await browser.close();
    if (serverProc) serverProc.kill();
  }

  const probe = await runCommand('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,bit_rate',
    '-of', 'json',
    opts.out,
  ]);
  console.log('Verified exported MP4:\n', probe.stdout);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
