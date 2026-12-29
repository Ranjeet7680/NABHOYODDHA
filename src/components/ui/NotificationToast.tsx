import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';

export const NotificationToast: React.FC = () => {
  const { notifications, dismissNotification, settings } = useGameStore();
  if (!settings.general.notifications || notifications.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-3 top-16 z-50 flex w-80 max-w-[92vw] flex-col gap-2">
      <AnimatePresence>
        {notifications.map((n) => (
          <motion.div
            key={n.id}
            initial={{ opacity: 0, y: -14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 48, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="pointer-events-auto ny-glass relative overflow-hidden rounded-xl border-l-2 border-l-cyan-400 p-3 text-xs text-white"
          >
            <div className="flex items-start gap-2.5">
              {n.type === 'achievement' ? (
                <Award className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              ) : n.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              ) : n.type === 'warning' ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              ) : (
                <Info className="h-4 w-4 shrink-0 text-cyan-300 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="font-bold text-amber-300">{n.title}</div>
                <div className="mt-0.5 text-slate-300">{n.message}</div>
              </div>
              <button
                type="button"
                onClick={() => dismissNotification(n.id)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
