import React, { useState } from 'react';
import { History, Radio, RotateCcw, SkipForward } from 'lucide-react';
import { DialogueManager } from '../../story/DialogueManager';
import type { DialogueEntry, StoryLangId } from '../../story/types';

interface RadioDialogueBoxProps {
  activeLine: DialogueEntry | null;
  history: DialogueEntry[];
  lang: StoryLangId;
  subtitleSize?: 'small' | 'medium' | 'large';
  onReplay: () => void;
  onSkip: () => void;
}

export const RadioDialogueBox: React.FC<RadioDialogueBoxProps> = ({
  activeLine,
  history,
  lang,
  subtitleSize = 'medium',
  onReplay,
  onSkip,
}) => {
  const [showLog, setShowLog] = useState(false);

  if (!activeLine && !showLog) return null;

  const speaker = activeLine ? DialogueManager.getSpeaker(activeLine) : null;
  const text = activeLine ? DialogueManager.getLocalizedText(activeLine, lang) : '';
  const fontSizeClass =
    subtitleSize === 'large'
      ? 'text-base sm:text-lg'
      : subtitleSize === 'small'
        ? 'text-xs'
        : 'text-sm';

  return (
    <div className="pointer-events-auto fixed bottom-24 left-1/2 z-40 w-[92%] max-w-xl -translate-x-1/2 space-y-2">
      {showLog && (
        <div className="max-h-44 overflow-y-auto rounded-xl border border-cyan-400/35 bg-[#071321]/92 p-3 text-xs backdrop-blur-md">
          <div className="mb-1.5 font-bold text-cyan-300 uppercase">Radio Transmission Log</div>
          {history.map((h) => {
            const sp = DialogueManager.getSpeaker(h);
            return (
              <div key={h.id} className="border-b border-white/10 py-1.5 last:border-0">
                <span className="font-bold text-amber-300">
                  {sp.name} ({sp.callsign}):
                </span>{' '}
                <span className="text-slate-200">{DialogueManager.getLocalizedText(h, lang)}</span>
              </div>
            );
          })}
        </div>
      )}

      {activeLine && speaker && (
        <div className="rounded-2xl border border-[#55E6FF]/45 bg-[#071321]/88 px-4 py-3 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 font-heading text-xs font-black text-slate-950"
                style={{ backgroundColor: speaker.badgeColor }}
              >
                {speaker.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <span>{speaker.name}</span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                    {speaker.callsign}
                  </span>
                </div>
                <div className="text-[10px] text-cyan-300">{speaker.role}</div>
              </div>
            </div>

            {/* Animated Radio Waveform & Actions */}
            <div className="flex items-center gap-2">
              <div className="flex items-end gap-0.5 h-4">
                {[3, 6, 10, 5, 9, 4].map((h, idx) => (
                  <span
                    key={idx}
                    className="w-0.5 rounded-full bg-cyan-400 animate-pulse"
                    style={{ height: `${h + 4}px`, animationDelay: `${idx * 90}ms` }}
                  />
                ))}
              </div>
              <Radio className="h-3.5 w-3.5 text-emerald-400" />
              <button
                type="button"
                onClick={onReplay}
                title="Replay Radio Line"
                className="rounded border border-white/15 p-1 text-slate-300 hover:text-cyan-300"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setShowLog((v) => !v)}
                title="Dialogue History"
                className="rounded border border-white/15 p-1 text-slate-300 hover:text-amber-300"
              >
                <History className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={onSkip}
                title="Dismiss Radio Line"
                className="rounded border border-amber-400/40 bg-amber-500/15 p-1 text-amber-200"
              >
                <SkipForward className="h-3 w-3" />
              </button>
            </div>
          </div>

          <p className={`mt-2 font-medium leading-relaxed text-[#F5F8FF] ${fontSizeClass}`}>
            “{text}”
          </p>
        </div>
      )}
    </div>
  );
};
