import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Mail, RefreshCw } from 'lucide-react';
import { refreshEmailVerified, resendVerificationEmail } from '../../services/authService';
import { useGameStore } from '../../store/useGameStore';

export const VerifyEmailPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, updateProfile } = useGameStore();
  const [cooldown, setCooldown] = useState(0);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleResend = async () => {
    if (cooldown > 0) return;
    try {
      await resendVerificationEmail();
      setCooldown(60);
      setStatus('Verification email sent. Check your inbox and spam folder.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to send email right now.');
    }
  };

  const handleRefresh = async () => {
    const ok = await refreshEmailVerified();
    if (ok) {
      updateProfile({ emailVerified: true });
      navigate('/verification-success');
    } else {
      setStatus('Email is still unverified. Click the link in your inbox, then refresh.');
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
      <div className="ny-glass w-full max-w-md rounded-2xl p-6 text-center">
        <Mail className="mx-auto h-10 w-10 text-cyan-300" />
        <h1 className="font-heading mt-3 text-xl font-bold">Verify Pilot Email</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          A verification email was sent to <strong className="text-white">{profile.email ?? 'your email'}</strong>.
        </p>

        {status && (
          <div className="mt-3 rounded-lg border border-cyan-400/30 bg-cyan-500/10 p-2.5 text-xs text-cyan-200">
            {status}
          </div>
        )}

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            className="ny-btn-gold flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl text-xs"
          >
            <RefreshCw className="h-4 w-4" /> Refresh Verification Status
          </button>
          <button
            type="button"
            disabled={cooldown > 0}
            onClick={handleResend}
            className="min-h-[44px] w-full rounded-xl border border-white/20 bg-white/5 text-xs font-semibold text-slate-200 disabled:opacity-50"
          >
            {cooldown > 0 ? `Resend Email (${cooldown}s)` : 'Resend Verification Email'}
          </button>
          <Link
            to="/hangar"
            className="block pt-2 text-xs font-semibold text-amber-300 hover:underline"
          >
            Enter Hangar Now →
          </Link>
        </div>
      </div>
    </div>
  );
};

export const VerificationSuccessPage: React.FC = () => (
  <div className="flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
    <div className="ny-glass w-full max-w-md rounded-2xl p-6 text-center">
      <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-400" />
      <h1 className="font-heading mt-3 text-xl font-bold">Email Verified!</h1>
      <p className="mt-2 text-xs text-slate-300">
        Your SKYROOT Pilot dossier is verified and ready for cloud sync.
      </p>
      <Link to="/hangar" className="ny-btn-gold mt-5 inline-flex min-h-[44px] items-center rounded-xl px-6 text-xs">
        Enter Hangar
      </Link>
    </div>
  </div>
);
