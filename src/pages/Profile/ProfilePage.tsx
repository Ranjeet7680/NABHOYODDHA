import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Plane, Save, Trophy } from 'lucide-react';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { computeRankAndLevel, LIVERIES, PILOT_AVATARS } from '../../data/gameCatalog';
import { useGameStore } from '../../store/useGameStore';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, authMode, flights, achievements, updateProfile, signOutSession, pushNotification } = useGameStore();
  const [callsign, setCallsign] = useState(profile.callsign);
  const [avatarId, setAvatarId] = useState(profile.avatarId);

  const { nextLevelXp } = computeRankAndLevel(profile.xp);
  const livery = LIVERIES.find((l) => l.id === profile.selectedLivery) ?? LIVERIES[0];
  const bestTime = flights
    .filter((f) => f.missionId === 'time-trial' && f.result === 'completed' && !f.assisted)
    .reduce<number | null>((acc, f) => {
      const t = f.durationSec + f.penaltiesSec;
      return acc === null || t < acc ? t : acc;
    }, null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (callsign.trim().length < 2) return;
    updateProfile({ callsign: callsign.trim().toUpperCase(), avatarId });
    pushNotification({ title: 'Profile Updated', message: 'Callsign and emblem saved.', type: 'success' });
  };

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="ny-panel-metallic rounded-2xl p-6 lg:col-span-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/50 bg-slate-900 text-3xl">
                {PILOT_AVATARS.find((a) => a.id === avatarId)?.symbol ?? '🦅'}
              </div>
              <div>
                <div className="text-xs font-bold tracking-widest text-amber-400 uppercase">{profile.rank}</div>
                <h1 className="font-heading text-2xl font-black text-white">{profile.callsign}</h1>
                <div className="text-xs text-slate-400">
                  Level {profile.level} · {profile.xp} / {nextLevelXp} XP
                </div>
              </div>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Edit Callsign</label>
                <input
                  type="text"
                  maxLength={20}
                  value={callsign}
                  onChange={(e) => setCallsign(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 text-sm uppercase text-white"
                />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-1.5">Pilot Emblem</div>
                <div className="grid grid-cols-4 gap-2">
                  {PILOT_AVATARS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarId(av.id)}
                      className={`rounded-xl border p-2 text-center ${
                        avatarId === av.id ? 'border-amber-400 bg-amber-400/15' : 'border-white/10 bg-slate-900/60'
                      }`}
                    >
                      <span className="text-xl">{av.symbol}</span>
                    </button>
                  ))}
                </div>
              </div>
              <button type="submit" className="ny-btn-gold flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl text-xs">
                <Save className="h-4 w-4" /> Save Pilot Profile
              </button>
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              {authMode === 'guest' ? (
                <Link to="/login" className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-xs font-bold text-cyan-200">
                  Link Cloud Account
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void signOutSession().then(() => navigate('/login'))}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/40 text-xs font-bold text-rose-200"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              )}
            </div>
          </section>

          <section className="space-y-4 lg:col-span-7">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                ['Total Flight Hours', `${(profile.totalFlightTimeSec / 3600).toFixed(2)} hrs`],
                ['Total Distance', `${profile.totalDistanceKm.toFixed(1)} km`],
                ['Completed Missions', `${profile.completedMissions}`],
                ['Best Island Relay', bestTime ? `${bestTime.toFixed(1)}s` : '—'],
                ['Badges Unlocked', `${Object.keys(achievements).length} / 30`],
                ['Registered', new Date(profile.createdAt).toLocaleDateString()],
              ].map(([label, val]) => (
                <div key={label} className="ny-glass rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">{label}</div>
                  <div className="font-heading mt-1 text-lg font-extrabold text-amber-300">{val}</div>
                </div>
              ))}
            </div>

            <div className="ny-glass rounded-2xl p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Plane className="h-6 w-6 text-cyan-300" />
                <div>
                  <div className="text-xs text-slate-400">Active Aircraft & Livery</div>
                  <div className="font-bold text-white">VAYU MK-I · {livery.name}</div>
                </div>
              </div>
              <Link to="/aircraft" className="min-h-[40px] flex items-center rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 text-xs font-bold text-cyan-200">
                Change Livery
              </Link>
            </div>

            <div className="ny-glass rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 font-heading text-sm font-bold text-amber-300">
                  <Trophy className="h-4 w-4" /> Recent Flight Records
                </div>
                <Link to="/records" className="text-xs text-cyan-300 hover:underline">View Full Log →</Link>
              </div>
              {flights.length === 0 ? (
                <p className="text-xs text-slate-400">No sorties logged yet. Launch from the Hangar to record your first flight.</p>
              ) : (
                <div className="space-y-2">
                  {flights.slice(0, 4).map((f) => (
                    <div key={f.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs">
                      <div>
                        <span className="font-bold text-white">{f.missionName}</span>
                        <span className="ml-2 text-slate-400">{f.durationSec}s · {f.distanceKm} km</span>
                      </div>
                      <span className={f.result === 'completed' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        +{f.xpEarned} XP
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
