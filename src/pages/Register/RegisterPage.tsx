import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, UserPlus } from 'lucide-react';
import artSunset from '../../assets/art-sunset-coast.jpg';
import { PILOT_AVATARS } from '../../data/gameCatalog';
import { useGameStore } from '../../store/useGameStore';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { registerEmail, signInGoogle, authError, clearAuthError } = useGameStore();

  const [callsign, setCallsign] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [avatarId, setAvatarId] = useState(PILOT_AVATARS[0].id);
  const [terms, setTerms] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localErr, setLocalErr] = useState<string | null>(null);

  useEffect(() => {
    clearAuthError();
  }, [clearAuthError]);

  const strength = (() => {
    let s = 0;
    if (password.length >= 8) s += 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) s += 1;
    if (/\d/.test(password)) s += 1;
    if (/[^A-Za-z0-9]/.test(password)) s += 1;
    return s;
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr(null);
    if (callsign.trim().length < 2) {
      setLocalErr('Pilot callsign must be at least 2 characters.');
      return;
    }
    if (password.length < 8) {
      setLocalErr('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setLocalErr('Passwords do not match.');
      return;
    }
    if (!terms) {
      setLocalErr('Please accept the Terms and Privacy Notice to create an account.');
      return;
    }
    setBusy(true);
    try {
      await registerEmail(callsign.trim().toUpperCase(), email, password, avatarId);
      navigate('/verify-email');
    } catch {
      // authError from store
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="scrollable-page relative min-h-[100dvh] w-screen bg-[#040810] px-4 py-6 text-white">
      <img src={artSunset} alt="" className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-20" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#040810]/90 to-[#071321]/95" />

      <div className="relative z-10 mx-auto max-w-lg">
        <Link to="/login" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200">
          <ArrowLeft className="h-4 w-4" /> Back to Sign In
        </Link>

        <div className="ny-glass rounded-2xl p-6 sm:p-7">
          <h1 className="font-heading text-2xl font-black text-white">Create Pilot Account</h1>
          <p className="mt-1 text-xs text-slate-400">
            Initialize your isolated Nabhoyoddha flight dossier on SKYROOT Cloud.
          </p>

          {(localErr || authError) && (
            <div role="alert" className="mt-4 rounded-xl border border-rose-500/50 bg-rose-950/75 px-3.5 py-2.5 text-xs text-rose-200">
              {localErr || authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="reg-callsign" className="block text-xs font-semibold text-slate-300 mb-1">
                Pilot Callsign
              </label>
              <input
                id="reg-callsign"
                type="text"
                required
                maxLength={20}
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                placeholder="GARUDA-01"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 text-sm uppercase text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-300 mb-1">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="pilot@skyroot.in"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label htmlFor="reg-pass" className="block text-xs font-semibold text-slate-300 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 pr-11 text-sm text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Toggle Password"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {/* Password strength meter */}
              <div className="mt-1.5 flex items-center gap-1.5">
                {[1, 2, 3, 4].map((lvl) => (
                  <div
                    key={lvl}
                    className={`h-1 flex-1 rounded-full ${
                      strength >= lvl
                        ? strength >= 3
                          ? 'bg-emerald-400'
                          : 'bg-amber-400'
                        : 'bg-slate-800'
                    }`}
                  />
                ))}
                <span className="text-[10px] text-slate-400">
                  {strength <= 1 ? 'Weak' : strength === 2 ? 'Fair' : strength === 3 ? 'Good' : 'Strong'}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-300 mb-1">
                Confirm Password
              </label>
              <input
                id="reg-confirm"
                type={showPass ? 'text' : 'password'}
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1.5">Select Pilot Emblem</div>
              <div className="grid grid-cols-4 gap-2">
                {PILOT_AVATARS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    className={`flex flex-col items-center rounded-xl border p-2 text-xs ${
                      avatarId === av.id
                        ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                        : 'border-white/10 bg-slate-900/70 text-slate-300'
                    }`}
                  >
                    <span className="text-lg">{av.symbol}</span>
                    <span className="mt-0.5 text-[10px] truncate w-full text-center">{av.label.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-amber-400"
              />
              <span>
                I accept the{' '}
                <Link to="/terms" className="text-cyan-300 underline">Terms</Link> and{' '}
                <Link to="/privacy" className="text-cyan-300 underline">Privacy Information</Link>.
              </span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="ny-btn-gold flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-sm disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              {busy ? 'Creating Pilot Profile...' : 'Create Account'}
            </button>
          </form>

          <button
            type="button"
            disabled={busy}
            onClick={() => void signInGoogle(true).then(() => navigate('/hangar'))}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center rounded-xl border border-white/20 bg-white/10 text-xs font-bold text-white hover:bg-white/15"
          >
            Register with Google
          </button>
        </div>
      </div>
    </div>
  );
};
