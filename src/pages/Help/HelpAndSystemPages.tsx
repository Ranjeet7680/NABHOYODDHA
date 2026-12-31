import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, Compass, Gamepad2, Keyboard, Map, Smartphone, WifiOff } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import artValley from '../../assets/art-river-valley.jpg';
import logoImg from '../../assets/logo-nabhoyoddha.jpg';
import { TopNavBar } from '../../components/layout/TopNavBar';

export const HelpPage: React.FC = () => {
  const [pdfTab, setPdfTab] = useState<'none' | 'handbook' | 'map'>('none');

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold tracking-[0.2em] text-cyan-300 uppercase">Pilot Documentation & Guides</div>
            <h1 className="font-heading text-2xl sm:text-3xl font-black text-white">Help Center</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPdfTab(pdfTab === 'handbook' ? 'none' : 'handbook')}
              className="flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-400/15 px-4 text-xs font-bold text-amber-200"
            >
              <BookOpen className="h-4 w-4" /> Pilot Handbook PDF
            </button>
            <button
              type="button"
              onClick={() => setPdfTab(pdfTab === 'map' ? 'none' : 'map')}
              className="flex min-h-[42px] items-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 text-xs font-bold text-cyan-200"
            >
              <Map className="h-4 w-4" /> World Map PDF
            </button>
          </div>
        </div>

        {pdfTab !== 'none' && (() => {
          const baseOrigin = Capacitor.isNativePlatform() ? 'https://nabhoyoddha.vercel.app' : '';
          const pdfUrl =
            pdfTab === 'handbook'
              ? `${baseOrigin}/docs/Nabhoyoddha_Pilot_Handbook.pdf`
              : `${baseOrigin}/docs/Nabhoyoddha_World_Map.pdf`;
          return (
            <div className="ny-panel-metallic overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs">
                <span className="font-bold text-amber-300">
                  {pdfTab === 'handbook' ? 'Nabhoyoddha Pilot Handbook (14 pages)' : 'The Nila Coast World Map'}
                </span>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-300 underline"
                >
                  Open PDF Guide
                </a>
              </div>
              <iframe
                title="Reference PDF Viewer"
                src={pdfUrl}
                className="h-[540px] w-full bg-slate-900"
              />
            </div>
          );
        })()}

        {/* Controls Guides */}
        <div className="grid gap-4 md:grid-cols-3 text-xs">
          <div className="ny-glass rounded-2xl p-5 space-y-2">
            <div className="flex items-center gap-2 font-heading text-sm font-bold text-amber-300">
              <Keyboard className="h-4 w-4" /> Desktop Controls
            </div>
            <ul className="space-y-1 text-slate-300">
              <li><strong>W / S:</strong> Throttle Up / Down</li>
              <li><strong>A / D:</strong> Bank Left / Right</li>
              <li><strong>Up / Down Arrows:</strong> Pitch Nose</li>
              <li><strong>Q / E:</strong> Yaw Rudder</li>
              <li><strong>Shift:</strong> Afterburner Boost</li>
              <li><strong>C:</strong> Cycle 8 Cameras · <strong>H:</strong> HUD</li>
              <li><strong>P:</strong> Autopilot · <strong>R:</strong> Reset</li>
              <li><strong>V:</strong> 55s Evolution · <strong>G:</strong> Basic/Ultra</li>
              <li><strong>M:</strong> World Map · <strong>Esc:</strong> Pause</li>
            </ul>
          </div>

          <div className="ny-glass rounded-2xl p-5 space-y-2">
            <div className="flex items-center gap-2 font-heading text-sm font-bold text-cyan-300">
              <Smartphone className="h-4 w-4" /> Mobile Touch & Gyro
            </div>
            <ul className="space-y-1 text-slate-300">
              <li><strong>Left Thumb:</strong> Virtual Stick (Pitch & Roll) + Yaw Buttons</li>
              <li><strong>Right Thumb:</strong> Vertical Throttle Slider + Hold-to-Boost</li>
              <li><strong>Top Shortcuts:</strong> Camera, Autopilot, Pause, Mini-map</li>
              <li><strong>Tilt Steering:</strong> Enable Gyroscope in Settings → Controls</li>
              <li><strong>Left-Handed Mode:</strong> Swap sides in Settings → Controls</li>
            </ul>
          </div>

          <div className="ny-glass rounded-2xl p-5 space-y-2">
            <div className="flex items-center gap-2 font-heading text-sm font-bold text-emerald-300">
              <Gamepad2 className="h-4 w-4" /> Gamepad (Xbox Layout)
            </div>
            <ul className="space-y-1 text-slate-300">
              <li><strong>Left Stick:</strong> Roll & Pitch</li>
              <li><strong>Right Stick:</strong> Free Camera Orbit</li>
              <li><strong>RT / LT:</strong> Throttle Up / Down</li>
              <li><strong>LB / RB:</strong> Yaw Left / Right</li>
              <li><strong>A:</strong> Afterburner · <strong>Y:</strong> Camera</li>
              <li><strong>Hold B:</strong> Reset Aircraft · <strong>Menu:</strong> Pause</li>
              <li><strong>D-Pad:</strong> Up HUD · Down AP · Left Basic/Ultra · Right 55s Tour</li>
            </ul>
          </div>
        </div>

        {/* FAQ */}
        <div className="ny-glass rounded-2xl p-5 space-y-3 text-xs">
          <h2 className="font-heading text-sm font-bold text-amber-300 uppercase">Frequently Asked Questions</h2>
          <div><strong className="text-white">How do I improve FPS on mobile or older laptops?</strong><p className="text-slate-400">Open Settings → Graphics and choose Automatic or Low. Lowering cloud and reflection quality provides the biggest boost.</p></div>
          <div><strong className="text-white">Can I play offline or without an account?</strong><p className="text-slate-400">Yes. Guest Mode stores all settings, flights, and achievements locally and works offline once installed as a PWA.</p></div>
          <div><strong className="text-white">Will resetting my game data delete my Google/Email account?</strong><p className="text-slate-400">No. Progress reset only clears data inside the isolated Nabhoyoddha game namespace.</p></div>
        </div>
      </main>
    </div>
  );
};

export const AboutPage: React.FC = () => (
  <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
    <TopNavBar />
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="ny-panel-metallic overflow-hidden rounded-2xl">
        <div className="relative h-52">
          <img src={artValley} alt="Vayu Jet" className="h-full w-full object-cover opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040810] to-transparent" />
          <div className="absolute bottom-5 left-6 flex items-center gap-4">
            <img src={logoImg} alt="Nabhoyoddha Logo" className="h-16 w-16 rounded-2xl border border-amber-400/50 object-cover" />
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-black text-white">NABHOYODDHA</h1>
              <div className="font-devanagari text-xl font-bold text-amber-400">नभोयोद्धा</div>
            </div>
          </div>
        </div>
        <div className="p-6 space-y-4 text-sm text-slate-300 leading-relaxed">
          <p className="font-heading text-base font-bold text-cyan-300">SKYROOT Gaming Technology</p>
          <p className="text-white font-semibold">Designed and Developed by Ranjeet Kumar</p>
          <p className="text-xs">
            NABHOYODDHA is a cross-platform 3D arcade flight simulator set across the 48 × 48 km Nila Coast, featuring the twin-engine Vayu fighter jet, 7 gameplay modes, 8 dynamic cameras, 11 progressive WebGL shader upgrades, and isolated Firebase cloud persistence.
          </p>
          <div className="flex flex-wrap gap-3 pt-2 text-xs">
            <Link to="/privacy" className="text-cyan-300 underline">Privacy Information</Link>
            <Link to="/terms" className="text-cyan-300 underline">Terms & Conditions (Draft)</Link>
            <Link to="/help" className="text-amber-300 underline">Help Center & PDFs</Link>
          </div>
        </div>
      </div>
    </main>
  </div>
);

export const PrivacyPage: React.FC = () => (
  <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
    <TopNavBar />
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-4 text-xs leading-relaxed text-slate-300">
      <h1 className="font-heading text-2xl font-bold text-white">Privacy Information</h1>
      <p>NABHOYODDHA stores pilot profiles, settings, flight logs, and achievement badges exclusively under the isolated Firestore path <code>games/nabhoyoddha/players/&#123;uid&#125;</code>.</p>
      <p>Guest Mode saves progress locally on your device only. Passwords are never stored in Firestore. Firebase Analytics initializes only in production browsers when explicitly consented in Settings → Account & Privacy.</p>
      <Link to="/hangar" className="inline-block text-cyan-300 underline">← Return to Hangar</Link>
    </main>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
    <TopNavBar />
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-4 text-xs leading-relaxed text-slate-300">
      <h1 className="font-heading text-2xl font-bold text-white">Terms and Conditions (Owner Review Draft)</h1>
      <p>Draft notice for SKYROOT Gaming Technology / Ranjeet Kumar review prior to public distribution. Fictional Nila Coast locations and aircraft performance figures are designed for entertainment simulation.</p>
      <Link to="/hangar" className="inline-block text-cyan-300 underline">← Return to Hangar</Link>
    </main>
  </div>
);

export const SystemStatusPage: React.FC<{ kind: 'offline' | 'unsupported' | 'webgl' | 'network' | '404' }> = ({ kind }) => {
  const meta = {
    offline: { title: 'You Are Offline', msg: 'Cloud sync is paused. You can continue flying offline in Guest Mode.', icon: WifiOff },
    unsupported: { title: 'Unsupported Browser', msg: 'Please update to a modern Chrome, Safari, Edge, or Firefox browser with WebGL 2 support.', icon: AlertTriangle },
    webgl: { title: 'WebGL 2 Context Unavailable', msg: 'Hardware 3D acceleration is disabled or blocked on this device. Enable WebGL in browser settings.', icon: AlertTriangle },
    network: { title: 'Network Connection Error', msg: 'Unable to reach SKYROOT Cloud services. Retry or switch to offline Guest Mode.', icon: WifiOff },
    '404': { title: '404 · Sector Not Found', msg: 'This airspace sector does not exist on the Nila Coast chart.', icon: Compass },
  }[kind];
  const Icon = meta.icon;

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
      <div className="ny-glass max-w-md rounded-2xl p-6 text-center">
        <Icon className="mx-auto h-10 w-10 text-amber-400" />
        <h1 className="font-heading mt-3 text-xl font-bold">{meta.title}</h1>
        <p className="mt-2 text-xs text-slate-300">{meta.msg}</p>
        <div className="mt-5 flex justify-center gap-3">
          <Link to="/hangar" className="ny-btn-gold inline-flex min-h-[44px] items-center rounded-xl px-5 text-xs">
            Return to Hangar
          </Link>
        </div>
      </div>
    </div>
  );
};
