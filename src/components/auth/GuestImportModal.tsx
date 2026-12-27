import React from 'react';
import { CloudUpload, ShieldAlert } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';

export const GuestImportModal: React.FC = () => {
  const { pendingGuestImport, resolveGuestImport } = useGameStore();
  if (!pendingGuestImport) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="ny-panel-metallic w-full max-w-md rounded-2xl p-6 text-white">
        <div className="flex items-center gap-3 text-amber-400">
          <CloudUpload className="h-6 w-6" />
          <h2 className="font-heading text-lg font-bold">Import Guest Progress?</h2>
        </div>
        <p className="mt-3 text-sm text-slate-300 leading-relaxed">
          We found local Guest Mode progress on this device (
          <strong className="text-white">{pendingGuestImport.profile.xp} XP</strong>,{' '}
          <strong className="text-white">{pendingGuestImport.flights.length} flights</strong>,{' '}
          <strong className="text-white">{Object.keys(pendingGuestImport.achievements).length} badges</strong>).
          Would you like to merge it into your cloud Pilot Profile without overwriting existing cloud records?
        </p>
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-cyan-400/30 bg-cyan-500/10 p-2.5 text-xs text-cyan-200">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>Your cloud data stays intact. Choosing &ldquo;Keep Cloud Only&rdquo; discards local guest progress.</span>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            onClick={() => void resolveGuestImport(false)}
            className="min-h-[44px] rounded-lg border border-white/20 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-white/5"
          >
            Keep Cloud Only
          </button>
          <button
            type="button"
            onClick={() => void resolveGuestImport(true)}
            className="ny-btn-gold min-h-[44px] rounded-lg px-4 py-2 text-xs"
          >
            Merge Guest Progress
          </button>
        </div>
      </div>
    </div>
  );
};
