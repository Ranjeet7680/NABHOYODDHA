import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Wrench,
} from 'lucide-react';
import {
  ARENA_MAPS,
  BOT_DIFFICULTIES,
  COMBAT_MODES,
  GARUDA_BOT_NAMES,
  VAJRA_BOT_NAMES,
  getWeaponById,
  loadWeaponLoadout,
  type ArenaMapId,
  type BotDifficultyId,
  type CombatModeId,
  type WeaponSlot,
} from '../../game/combat/CombatCatalog';
import { CombatArenaEngine, type CombatHudSnapshot } from '../../game/combat/CombatArenaEngine';
import { useGameStore } from '../../store/useGameStore';

function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.max(0, Math.floor(sec % 60));
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const AkashaYuddhaPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const rawMode = (params.get('mode') || 'tdm') as CombatModeId;
  const modeId: CombatModeId = COMBAT_MODES[rawMode] ? rawMode : 'tdm';
  const modeDef = COMBAT_MODES[modeId];

  const { profile, pushNotification } = useGameStore();
  const [loadout] = useState(() => loadWeaponLoadout());
  const [phase, setPhase] = useState<'setup' | 'playing'>('setup');
  const [mapId, setMapId] = useState<ArenaMapId>('nila-coast');
  const [difficulty, setDifficulty] = useState<BotDifficultyId>('yoddha');
  const [victoryScore, setVictoryScore] = useState<number>(modeDef.defaultVictoryScore);
  const [hud, setHud] = useState<CombatHudSnapshot | null>(null);
  const [matchKey, setMatchKey] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<CombatArenaEngine | null>(null);
  const rewardedRef = useRef(false);

  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    rewardedRef.current = false;

    const eng = new CombatArenaEngine(
      canvas,
      {
        modeId,
        mapId,
        difficulty,
        loadout,
        aircraftId: profile.selectedAircraft,
        playerCallsign: profile.callsign || 'VAYU-01',
        victoryScore,
        durationSec: modeDef.defaultDurationSec,
      },
      (snap) => {
        setHud(snap);
        if ((snap.matchState === 'VICTORY' || snap.matchState === 'DEFEAT') && !rewardedRef.current) {
          rewardedRef.current = true;
          pushNotification({
            title: snap.matchState === 'VICTORY' ? 'विजयः · Victory!' : 'Match Complete',
            message: `${modeDef.name} ended ${snap.garudaScore} – ${snap.vajraScore}. MVP: ${snap.mvpName}`,
            type: snap.matchState === 'VICTORY' ? 'success' : 'info',
          });
        }
      },
    );
    engineRef.current = eng;

    return () => {
      eng.dispose();
      engineRef.current = null;
    };
  }, [phase, matchKey, modeId, mapId, difficulty, victoryScore, loadout, profile.selectedAircraft, profile.callsign, modeDef.defaultDurationSec, modeDef.name, pushNotification]);

  const restartMatch = () => {
    setHud(null);
    setMatchKey((k) => k + 1);
  };

  if (phase === 'setup') {
    return (
      <div className="flex min-h-[100dvh] flex-col bg-[#040914] text-white">
        <header className="flex items-center justify-between border-b border-white/10 bg-[#050e1c]/90 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/hangar')}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#071321] px-3 text-xs font-bold text-slate-300 hover:border-cyan-400"
            >
              <ArrowLeft className="h-4 w-4" /> Hangar
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-lg font-black tracking-wider text-white uppercase">
                  {modeDef.name}
                </h1>
                <span className="text-sm font-bold text-[#FFB341]">{modeDef.sanskrit}</span>
              </div>
              <div className="text-[11px] text-[#55E6FF]">{modeDef.subtitle} · Offline AI Bot Match</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/astrashala')}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/12 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
          >
            <Wrench className="h-3.5 w-3.5" /> Astrashala
          </button>
        </header>

        <main className="mx-auto grid w-full max-w-6xl flex-1 gap-5 p-4 sm:p-6 lg:grid-cols-12">
          {/* Team A vs Team B Preview */}
          <section className="space-y-4 lg:col-span-7">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#55E6FF]/50 bg-gradient-to-br from-[#071c36] to-[#051120] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-heading text-sm font-black text-[#55E6FF]">TEAM A · GARUDA</span>
                  <span className="rounded bg-[#55E6FF]/20 px-2 py-0.5 text-[10px] font-bold text-[#55E6FF]">
                    {modeDef.teamSize} PILOTS
                  </span>
                </div>
                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-[#55E6FF]/15 px-3 py-2 font-bold text-white">
                    <span>{profile.callsign} (YOU)</span>
                    <span className="text-[10px] text-amber-300">LEADER</span>
                  </div>
                  {GARUDA_BOT_NAMES.slice(0, Math.max(0, modeDef.teamSize - 1)).map((b) => (
                    <div key={b.callsign} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5 text-slate-300">
                      <span>{b.name}</span>
                      <span className="text-[10px] text-cyan-300">{b.role} · AI</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-orange-500/50 bg-gradient-to-br from-[#2a120a] to-[#0f0808] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-heading text-sm font-black text-orange-400">TEAM B · VAJRA</span>
                  <span className="rounded bg-orange-500/20 px-2 py-0.5 text-[10px] font-bold text-orange-300">
                    {modeId === 'jivana' ? 4 : modeId === 'training' || modeId === 'testing' ? 2 : modeDef.teamSize} AI BOTS
                  </span>
                </div>
                <div className="mt-3 space-y-1.5 text-xs">
                  {VAJRA_BOT_NAMES.slice(
                    0,
                    modeId === 'jivana' ? 4 : modeId === 'training' || modeId === 'testing' ? 2 : modeDef.teamSize,
                  ).map((b) => (
                    <div key={b.callsign} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5 text-orange-100">
                      <span>{b.name}</span>
                      <span className="text-[10px] text-orange-300">{b.role} · AI</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Arena Selection */}
            <div className="rounded-2xl border border-white/12 bg-[#061425]/90 p-4">
              <div className="mb-3 text-[10px] font-bold tracking-[0.2em] text-[#55E6FF] uppercase">
                // SELECT ARENA ({ARENA_MAPS.length} MAPS)
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ARENA_MAPS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMapId(m.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      mapId === m.id
                        ? 'border-[#FFB341] bg-[#FFB341]/14'
                        : 'border-white/10 bg-[#040c17] hover:border-cyan-400/40'
                    }`}
                  >
                    <div className="font-heading text-xs font-black text-white">{m.name}</div>
                    <div className="text-[10px] font-bold text-[#FFB341]">{m.sanskrit}</div>
                    <div className="mt-1 text-[10px] text-slate-400">{m.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Match Controls & Start */}
          <section className="flex flex-col gap-4 lg:col-span-5">
            <div className="rounded-2xl border border-white/12 bg-[#061425]/90 p-4">
              <div className="mb-2.5 text-[10px] font-bold tracking-[0.2em] text-[#55E6FF] uppercase">
                // BOT DIFFICULTY
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['shishya', 'yoddha', 'veera', 'maharathi'] as BotDifficultyId[]).map((d) => {
                  const spec = BOT_DIFFICULTIES[d];
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        difficulty === d
                          ? 'border-[#55E6FF] bg-[#55E6FF]/15'
                          : 'border-white/10 bg-[#040c17] hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-heading text-xs font-black text-white">{spec.name}</span>
                        <span className="text-[10px] text-[#FFB341]">{spec.sanskrit}</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{spec.label}</div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">Victory Score Target</span>
                  <span className="font-mono font-black text-[#FFB341]">{victoryScore} PTS</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={40}
                  step={5}
                  value={victoryScore}
                  onChange={(e) => setVictoryScore(Number(e.target.value))}
                  className="w-full accent-[#FFB341]"
                />
              </div>

              <div className="mt-4 rounded-xl border border-white/10 bg-[#040c17]/80 p-3 text-xs">
                <div className="mb-1.5 text-[10px] font-bold text-[#55E6FF] uppercase">Equipped Loadout</div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-200">
                  <span>Primary: <strong>{getWeaponById(loadout.primary).name}</strong></span>
                  <span>Secondary: <strong>{getWeaponById(loadout.secondary).name}</strong></span>
                  <span>Special: <strong>{getWeaponById(loadout.special).name}</strong></span>
                  <span>Defense: <strong>{getWeaponById(loadout.defensive).name}</strong></span>
                  <span className="col-span-2 text-amber-300">Ultimate: <strong>{getWeaponById(loadout.ultimate).name}</strong></span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPhase('playing')}
              className="ny-btn-gold flex min-h-[58px] items-center justify-center gap-2.5 rounded-2xl font-heading text-lg font-black tracking-[0.14em] text-[#071321] uppercase shadow-[0_0_28px_rgba(255,179,65,0.45)]"
            >
              <Swords className="h-5 w-5" />
              <span>START MATCH · आकाश युद्ध</span>
            </button>
            <div className="rounded-xl border border-white/10 bg-[#061425]/70 px-3 py-2 text-center text-[11px] text-slate-400">
              Controls: WASD/Arrows Fly · Shift Boost · Space/Click Primary · E Secondary · Q Special · F Kavacha · R Ultimate · Tab Lock
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#040914] text-white select-none">
      <canvas ref={canvasRef} id="combat-canvas" className="block h-full w-full" />

      {hud && (
        <>
          {/* TOP CENTER: TDM SCOREBOARD & TIMER */}
          <div className="pointer-events-none fixed left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-white/15 bg-[#050e1c]/82 px-4 py-2 backdrop-blur-md">
            <div className="text-right">
              <div className="text-[10px] font-bold tracking-wider text-[#55E6FF]">GARUDA</div>
              <div className="font-mono text-2xl font-black leading-none text-[#55E6FF]">{hud.garudaScore}</div>
            </div>
            <div className="border-x border-white/15 px-3 text-center">
              <div className="font-mono text-sm font-black text-white">{fmtClock(hud.remainingSec)}</div>
              <div className="text-[9px] font-bold tracking-widest text-[#FFB341]">
                {modeId === 'tdm' ? '4 VS 4' : modeDef.name.toUpperCase()}
              </div>
            </div>
            <div className="text-left">
              <div className="text-[10px] font-bold tracking-wider text-orange-400">VAJRA</div>
              <div className="font-mono text-2xl font-black leading-none text-orange-400">{hud.vajraScore}</div>
            </div>
          </div>

          {/* TOP LEFT: Player & Arena Info */}
          <div className="pointer-events-none fixed left-3 top-3 z-20 hidden sm:flex flex-col gap-1.5 rounded-xl border border-[#55E6FF]/30 bg-[#050e1c]/80 px-3 py-2 backdrop-blur-md text-xs">
            <div className="flex items-center gap-2 font-black text-white">
              <span className="text-[#55E6FF]">{profile.callsign}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-amber-300">{hud.fps} FPS</span>
            </div>
            <div className="text-[10px] text-slate-300">
              Structures: <strong className="text-[#FFB341]">{hud.structuresAlive}/{hud.structuresTotal}</strong>
            </div>
            <div className="text-[10px] text-slate-400">
              Target Score: {hud.victoryScore} pts · {BOT_DIFFICULTIES[hud.difficulty].name}
            </div>
          </div>

          {/* TOP RIGHT: Kill Feed + Controls */}
          <div className="fixed right-3 top-3 z-20 flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => engineRef.current?.cycleTarget()}
                className="flex h-9 items-center gap-1 rounded-lg border border-[#55E6FF]/40 bg-[#050e1c]/85 px-2.5 text-[11px] font-bold text-[#55E6FF]"
              >
                <Target className="h-3.5 w-3.5" /> LOCK
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                aria-label="Pause Match"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-[#050e1c]/85 text-white"
              >
                {hud.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            </div>

            <div className="pointer-events-none flex flex-col items-end gap-1">
              {hud.killFeed.map((kf) => (
                <div
                  key={kf.id}
                  className="rounded-md border border-white/10 bg-[#040a14]/82 px-2.5 py-1 text-[10px] font-bold backdrop-blur-sm"
                >
                  <span className={kf.killerTeam === 'garuda' ? 'text-[#55E6FF]' : 'text-orange-400'}>
                    {kf.killer}
                  </span>{' '}
                  <span className="text-[#FFB341]">[{kf.weapon}]</span>{' '}
                  <span className="text-slate-300">{kf.victim}</span>
                </div>
              ))}
            </div>
          </div>

          {/* PROJECTED ARCADE TARGET BRACKETS */}
          <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
            {hud.targets.map((t) => (
              <div
                key={t.id}
                style={{ left: `${t.xPct}%`, top: `${t.yPct}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                <div
                  className={`flex flex-col items-center rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                    t.selected
                      ? 'border-[#FFB341] bg-[#FFB341]/20 text-[#FFB341]'
                      : 'border-orange-500/75 bg-black/55 text-orange-300'
                  }`}
                >
                  <span>{t.name} {t.distanceM}m</span>
                  <div className="mt-0.5 h-1 w-12 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-orange-400" style={{ width: `${t.hpPct}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* CENTER SVG FLIGHT RETICLE */}
          <div className="pointer-events-none fixed left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
            <svg viewBox="0 0 100 100" className="h-20 w-20 opacity-90">
              <g stroke={hud.hitMarkerAlpha > 0.1 ? '#FFB341' : '#66ffdc'} fill="none" strokeWidth="1.6">
                <circle cx="50" cy="50" r="12" />
                <path d="M10 40 V30 H30 M70 30 H90 V40 M10 60 V70 H30 M70 70 H90 V60 M35 50 H43 M57 50 H65 M50 35 V43 M50 57 V65" />
              </g>
            </svg>
          </div>

          {/* BOTTOM LEFT: HP, KAVACHA SHIELD, ENERGY, SPEED */}
          <div className="pointer-events-none fixed bottom-3 left-3 z-20 w-56 rounded-2xl border border-[#55E6FF]/35 bg-[#050e1c]/84 p-3 backdrop-blur-md">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-300">
              <span>{hud.playerSpeedKmh} km/h</span>
              <span>ALT {hud.playerAltM}m</span>
              <span>THR {hud.throttlePct}%</span>
            </div>
            <div className="mt-2 space-y-1.5 text-[10px] font-bold">
              <div>
                <div className="flex justify-between">
                  <span className="text-rose-300">HP</span>
                  <span className="font-mono">{hud.playerHp}/{hud.playerMaxHp}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-rose-400 transition-all" style={{ width: `${(hud.playerHp / hud.playerMaxHp) * 100}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between">
                  <span className="text-[#43E99A]">KAVACHA</span>
                  <span className="font-mono">{hud.playerShield}/{hud.playerMaxShield}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-[#43E99A] transition-all" style={{ width: `${(hud.playerShield / hud.playerMaxShield) * 100}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between">
                  <span className="text-[#55E6FF]">ENERGY</span>
                  <span className="font-mono">{hud.playerEnergy}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-[#55E6FF] transition-all" style={{ width: `${hud.playerEnergy}%` }} />
                </div>
              </div>
            </div>
            {hud.spawnProtected && (
              <div className="mt-1.5 text-[9px] font-bold text-[#43E99A] uppercase">Spawn Shield Active</div>
            )}
          </div>

          {/* BOTTOM RIGHT: ASTRA ABILITY COOLDOWN BUTTONS */}
          <div className="fixed bottom-3 right-3 z-20 flex flex-wrap justify-end gap-1.5 max-w-[340px]">
            {([
              { slot: 'primary' as WeaponSlot, keyLabel: 'SPC', icon: <Crosshair className="h-3.5 w-3.5" /> },
              { slot: 'secondary' as WeaponSlot, keyLabel: 'E', icon: <Swords className="h-3.5 w-3.5" /> },
              { slot: 'special' as WeaponSlot, keyLabel: 'Q', icon: <Sparkles className="h-3.5 w-3.5" /> },
              { slot: 'defensive' as WeaponSlot, keyLabel: 'F', icon: <Shield className="h-3.5 w-3.5" /> },
              { slot: 'ultimate' as WeaponSlot, keyLabel: 'R', icon: <Trophy className="h-3.5 w-3.5" /> },
            ]).map((item) => {
              const w = getWeaponById(loadout[item.slot]);
              const cd = hud.cooldowns[item.slot];
              const ready = cd <= 0.01;
              return (
                <button
                  key={item.slot}
                  type="button"
                  onClick={() => engineRef.current?.triggerAbility(item.slot)}
                  className={`flex min-h-[54px] min-w-[60px] flex-col items-center justify-center rounded-xl border px-2 text-[9px] font-black backdrop-blur-md transition ${
                    ready
                      ? 'border-[#55E6FF]/65 bg-[#07182b]/90 text-white active:scale-95'
                      : 'border-white/10 bg-slate-950/75 text-slate-500'
                  }`}
                >
                  <div style={{ color: ready ? w.color : '#64748b' }}>{item.icon}</div>
                  <span className="mt-0.5 uppercase truncate max-w-[54px]">{w.name}</span>
                  <span className="font-mono text-[8px] text-[#FFB341]">
                    {ready ? item.keyLabel : `${cd.toFixed(1)}s`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* MATCH COUNTDOWN */}
          {hud.matchState === 'COUNTDOWN' && (
            <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-black/35">
              <div className="text-center">
                <div className="font-heading text-6xl font-black text-[#FFB341] drop-shadow-[0_0_24px_rgba(255,179,65,0.7)]">
                  {hud.countdownSec > 0 ? hud.countdownSec : 'GO!'}
                </div>
                <div className="mt-2 font-heading text-lg font-bold tracking-[0.22em] text-[#55E6FF]">
                  {modeDef.name} · {modeDef.sanskrit}
                </div>
              </div>
            </div>
          )}

          {/* RESPAWN COUNTDOWN */}
          {hud.matchState === 'RESPAWNING' && (
            <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-black/45">
              <div className="rounded-2xl border border-rose-400/50 bg-[#071321]/92 px-8 py-5 text-center backdrop-blur-md">
                <div className="text-xs font-bold tracking-widest text-rose-300 uppercase">AIRCRAFT DOWN</div>
                <div className="mt-1 font-mono text-4xl font-black text-white">{hud.respawnSec}s</div>
                <div className="mt-1 text-xs text-slate-300">Respawning with Kavacha spawn shield...</div>
              </div>
            </div>
          )}

          {/* PAUSE MENU */}
          {hud.paused && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-sm">
              <div className="w-[90vw] max-w-sm rounded-2xl border border-[#55E6FF]/45 bg-[#061425] p-6 text-center">
                <h2 className="font-heading text-xl font-black tracking-wider text-white">MATCH PAUSED</h2>
                <div className="mt-5 grid gap-2.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    className="ny-btn-gold flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-black text-[#071321]"
                  >
                    <Play className="h-4 w-4 fill-current" /> Resume Match
                  </button>
                  <button
                    type="button"
                    onClick={restartMatch}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                  >
                    <RotateCcw className="h-4 w-4 text-[#FFB341]" /> Restart Match
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/hangar')}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#55E6FF]/35 bg-[#55E6FF]/10 text-xs font-bold text-[#55E6FF]"
                  >
                    Return to Hangar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VICTORY / DEFEAT / MVP SCOREBOARD */}
          {(hud.matchState === 'VICTORY' || hud.matchState === 'DEFEAT') && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
              <div className="w-full max-w-2xl rounded-2xl border border-[#FFB341]/55 bg-[#061425]/96 p-6">
                <div className="text-center">
                  <div className={`font-heading text-3xl font-black tracking-widest ${hud.matchState === 'VICTORY' ? 'text-[#43E99A]' : 'text-rose-400'}`}>
                    {hud.matchState === 'VICTORY' ? 'विजयः · VICTORY' : 'पराजयः · DEFEAT'}
                  </div>
                  <div className="mt-1 font-mono text-lg font-black text-white">
                    GARUDA {hud.garudaScore} — {hud.vajraScore} VAJRA
                  </div>
                  <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-amber-400/45 bg-amber-500/15 px-4 py-1 text-xs font-bold text-amber-200">
                    <Trophy className="h-3.5 w-3.5" /> MVP: {hud.mvpName} ({hud.mvpKills} Eliminations)
                  </div>
                </div>

                <div className="mt-4 max-h-56 overflow-y-auto rounded-xl border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/5 text-[10px] uppercase text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Pilot</th>
                        <th className="px-3 py-2">Team</th>
                        <th className="px-3 py-2">K</th>
                        <th className="px-3 py-2">D</th>
                        <th className="px-3 py-2">DMG</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {hud.combatants.map((c) => (
                        <tr key={c.id} className={c.isPlayer ? 'bg-[#55E6FF]/10 font-bold' : ''}>
                          <td className="px-3 py-1.5 text-white">{c.callsign}</td>
                          <td className={`px-3 py-1.5 uppercase ${c.team === 'garuda' ? 'text-[#55E6FF]' : 'text-orange-400'}`}>
                            {c.team}
                          </td>
                          <td className="px-3 py-1.5 font-mono">{c.kills}</td>
                          <td className="px-3 py-1.5 font-mono">{c.deaths}</td>
                          <td className="px-3 py-1.5 font-mono">{c.damageDealt}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={restartMatch}
                    className="ny-btn-gold min-h-[46px] rounded-xl font-heading text-sm font-black text-[#071321]"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/hangar')}
                    className="min-h-[46px] rounded-xl border border-[#55E6FF]/45 bg-[#55E6FF]/12 font-heading text-sm font-bold text-[#55E6FF]"
                  >
                    Return to Lobby
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
