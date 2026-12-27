import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Play } from 'lucide-react';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { TRAINING_LESSONS } from '../../data/gameCatalog';
import { useGameStore } from '../../store/useGameStore';

export const TrainingPage: React.FC = () => {
  const navigate = useNavigate();
  const { settings, completedLessons, completeLesson, setSelectedMission } = useGameStore();
  const isHi = settings.general.language === 'hi';

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold tracking-[0.2em] text-cyan-300 uppercase">Flight School · 8 Lessons</div>
            <h1 className="font-heading text-2xl sm:text-3xl font-black text-white">Training Academy</h1>
          </div>
          <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-300">
            Completed: {completedLessons.length} / {TRAINING_LESSONS.length}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {TRAINING_LESSONS.map((lesson) => {
            const done = completedLessons.includes(lesson.id);
            const steps = isHi ? lesson.stepsHi : lesson.steps;
            return (
              <div key={lesson.id} className={`ny-glass flex flex-col justify-between rounded-2xl p-5 ${done ? 'border-emerald-400/50' : ''}`}>
                <div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-amber-400">LESSON 0{lesson.number}</span>
                    <span className="text-cyan-300">+{lesson.xpReward} XP</span>
                  </div>
                  <h2 className="font-heading mt-1 text-lg font-bold text-white">
                    {isHi ? lesson.titleHi : lesson.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">{isHi ? lesson.summaryHi : lesson.summary}</p>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                    {steps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMission(lesson.practiceMode, lesson.practiceWaypoint);
                      navigate(`/play?mode=${lesson.practiceMode}&wp=${lesson.practiceWaypoint}`);
                    }}
                    className="ny-btn-gold flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Practice Sortie
                  </button>
                  <button
                    type="button"
                    onClick={() => completeLesson(lesson.id, lesson.xpReward)}
                    disabled={done}
                    className={`flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
                      done
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:border-cyan-400'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {done ? 'Completed' : 'Mark Complete'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
};
