import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, KeyRound, MailCheck } from 'lucide-react';
import {
  checkResetCode,
  completeEmailVerificationCode,
  completePasswordReset,
  mapAuthError,
  requestPasswordReset,
} from '../../services/authService';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await requestPasswordReset(email);
    } catch {
      // Privacy rule: always show generic reset confirmation message regardless of email existence
    } finally {
      setBusy(false);
      navigate('/reset-link-sent');
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
      <div className="ny-glass w-full max-w-md rounded-2xl p-6">
        <KeyRound className="h-8 w-8 text-amber-400" />
        <h1 className="font-heading mt-3 text-xl font-bold">Forgot Password</h1>
        <p className="mt-1 text-xs text-slate-300">
          Enter your pilot email address to receive a password reset link.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="pilot@skyroot.in"
            className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 text-sm text-white outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            disabled={busy}
            className="ny-btn-gold min-h-[44px] w-full rounded-xl text-sm"
          >
            {busy ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
        <Link to="/login" className="mt-4 block text-center text-xs text-cyan-300 hover:underline">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
};

export const ResetLinkSentPage: React.FC = () => (
  <div className="flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
    <div className="ny-glass w-full max-w-md rounded-2xl p-6 text-center">
      <MailCheck className="mx-auto h-10 w-10 text-emerald-400" />
      <h1 className="font-heading mt-3 text-xl font-bold">Reset Link Sent</h1>
      <p className="mt-2 text-xs leading-relaxed text-slate-300">
        If an account matches that email address, a password reset link has been dispatched to your inbox.
      </p>
      <Link to="/login" className="ny-btn-gold mt-5 inline-flex min-h-[44px] items-center rounded-xl px-6 text-xs">
        Return to Sign In
      </Link>
    </div>
  </div>
);

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const mode = params.get('mode') || 'resetPassword';
  const oobCode = params.get('oobCode') || '';

  const [newPass, setNewPass] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<'checking' | 'ready' | 'done' | 'error'>('checking');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!oobCode) {
      setStatus('error');
      setMessage('Missing Firebase action code in link.');
      return;
    }
    const run = async () => {
      try {
        if (mode === 'verifyEmail') {
          await completeEmailVerificationCode(oobCode);
          navigate('/verification-success', { replace: true });
          return;
        }
        await checkResetCode(oobCode);
        setStatus('ready');
      } catch (err) {
        setStatus('error');
        setMessage(mapAuthError(err));
      }
    };
    void run();
  }, [mode, navigate, oobCode]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 8 || newPass !== confirm) {
      setMessage('Passwords must match and be at least 8 characters.');
      return;
    }
    try {
      await completePasswordReset(oobCode, newPass);
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setMessage(mapAuthError(err));
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
      <div className="ny-glass w-full max-w-md rounded-2xl p-6">
        {status === 'checking' && <p className="text-sm text-cyan-300">Validating security code...</p>}
        {status === 'error' && (
          <div className="text-center">
            <AlertTriangle className="mx-auto h-9 w-9 text-rose-400" />
            <h1 className="font-heading mt-3 text-lg font-bold">Invalid or Expired Link</h1>
            <p className="mt-2 text-xs text-rose-200">{message}</p>
            <Link to="/forgot-password" className="mt-4 inline-block text-xs text-cyan-300 underline">
              Request a new link
            </Link>
          </div>
        )}
        {status === 'ready' && (
          <form onSubmit={handleConfirm} className="space-y-3.5">
            <h1 className="font-heading text-xl font-bold">Set New Password</h1>
            {message && <p className="text-xs text-rose-300">{message}</p>}
            <input
              type="password"
              required
              placeholder="New password (8+ chars)"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 text-sm"
            />
            <input
              type="password"
              required
              placeholder="Confirm new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 text-sm"
            />
            <button type="submit" className="ny-btn-gold min-h-[44px] w-full rounded-xl text-sm">
              Update Password
            </button>
          </form>
        )}
        {status === 'done' && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
            <h1 className="font-heading mt-3 text-lg font-bold">Password Updated</h1>
            <p className="mt-1 text-xs text-slate-300">You can now sign in with your new password.</p>
            <Link to="/login" className="ny-btn-gold mt-4 inline-flex min-h-[44px] items-center rounded-xl px-6 text-xs">
              Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export const AuthErrorPage: React.FC = () => (
  <div className="flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
    <div className="ny-glass w-full max-w-md rounded-2xl p-6 text-center">
      <AlertTriangle className="mx-auto h-10 w-10 text-rose-400" />
      <h1 className="font-heading mt-3 text-xl font-bold">Authentication Error</h1>
      <p className="mt-2 text-xs text-slate-300">
        Unable to complete Firebase sign-in. You can retry signing in or launch immediately in Guest Mode.
      </p>
      <div className="mt-5 flex justify-center gap-3">
        <Link to="/login" className="ny-btn-gold inline-flex min-h-[44px] items-center rounded-xl px-5 text-xs">
          Retry Login
        </Link>
      </div>
    </div>
  </div>
);
