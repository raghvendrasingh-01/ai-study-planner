import React from "react";
import { StudyPlan, computeReadiness, daysBetween, todayISO } from "../utils/scheduler";
import { formatDateReadable, formatMinutesHuman } from "../utils/storage";
import { PlusIcon, SparklesIcon, TrashIcon } from "./Icons";

interface SavedPlansViewProps {
  plans: StudyPlan[];
  activePlanId: string | null;
  onSelectPlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  onNewPlan: () => void;
  onLoadSamplePlan: () => void;
}

export const SavedPlansView: React.FC<SavedPlansViewProps> = ({
  plans,
  activePlanId,
  onSelectPlan,
  onDeletePlan,
  onNewPlan,
  onLoadSamplePlan,
}) => {
  const today = todayISO();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#4F46E5] dark:text-[#818CF8] font-semibold">
            Plan Archive
          </p>
          <h1 className="text-2xl font-bold text-[#18181B] dark:text-[#F8FAFC]">
            Saved Exam Plans
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLoadSamplePlan}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:border-[#4F46E5] transition-colors shadow-sm"
          >
            <SparklesIcon className="w-4 h-4" />
            <span>Load Sample Exam Plan</span>
          </button>
          <button
            type="button"
            onClick={onNewPlan}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] dark:bg-[#818CF8] dark:hover:bg-[#6366F1] text-white dark:text-slate-950 text-xs font-semibold transition-colors shadow-sm"
          >
            <PlusIcon className="w-4 h-4" />
            <span>New Plan</span>
          </button>
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-10 text-center">
          <h2 className="text-lg font-bold text-[#18181B] dark:text-[#F8FAFC]">
            No Saved Plans Yet
          </h2>
          <p className="text-sm text-[#71717A] dark:text-slate-400 mt-2 max-w-md mx-auto">
            Create your custom exam schedule or load the 4-subject B.Tech CSE sample plan immediately.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onLoadSamplePlan}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] dark:bg-[#818CF8] dark:hover:bg-[#6366F1] text-white dark:text-slate-950 text-sm font-semibold transition-colors"
            >
              <SparklesIcon className="w-4 h-4" />
              <span>Load Sample Exam Plan</span>
            </button>
            <button
              type="button"
              onClick={onNewPlan}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-sm font-semibold text-[#18181B] dark:text-[#F8FAFC] hover:border-[#4F46E5] transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Create Custom Plan</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {plans.map((p) => {
            const isActive = p.id === activePlanId;
            const readiness = computeReadiness(p);
            const daysLeft = daysBetween(today, p.examDate);
            const completed = p.tasks.filter((t) => t.completed).length;

            return (
              <div
                key={p.id}
                className={`rounded-2xl bg-white dark:bg-[#1E293B] border shadow-sm p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isActive
                    ? "border-[#4F46E5] dark:border-[#818CF8] ring-1 ring-[#4F46E5]/25"
                    : "border-[#E7E5E4] dark:border-slate-700"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      {isActive && (
                        <span className="inline-block text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] border border-[#4F46E5]/25 mb-1.5">
                          Active
                        </span>
                      )}
                      <h3 className="text-base font-bold text-[#18181B] dark:text-[#F8FAFC]">
                        {p.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeletePlan(p.id)}
                      aria-label={`Delete ${p.name}`}
                      className="p-1.5 rounded-lg bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-[#71717A] dark:text-slate-400 hover:text-[#E11D48] dark:hover:text-rose-400 transition-colors"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {p.subjects.map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-[11px] text-[#71717A] dark:text-slate-300"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.name}
                      </span>
                    ))}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-[#71717A] dark:text-slate-400">Readiness</span>
                      <span className="text-[#059669] dark:text-[#34D399] font-semibold">
                        {readiness}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#FAF8F5] dark:bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#059669] dark:bg-[#34D399]"
                        style={{ width: `${readiness}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E7E5E4] dark:border-slate-700 flex items-center justify-between gap-2">
                  <div className="text-[11px] font-mono tabular-nums text-[#71717A] dark:text-slate-400">
                    <span>{daysLeft}d left</span>
                    <span className="mx-1.5">·</span>
                    <span>
                      {completed}/{p.tasks.length} done
                    </span>
                    <span className="mx-1.5">·</span>
                    <span>{formatMinutesHuman(p.dailyStudyTime)}/d</span>
                    <div className="text-[10px] opacity-75 mt-0.5">
                      Exam {formatDateReadable(p.examDate)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPlan(p.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      isActive
                        ? "bg-[#FAF8F5] dark:bg-slate-900 text-[#18181B] dark:text-[#F8FAFC] border border-[#E7E5E4] dark:border-slate-700 hover:border-[#4F46E5]"
                        : "bg-[#4F46E5] hover:bg-[#4338CA] dark:bg-[#818CF8] dark:hover:bg-[#6366F1] text-white dark:text-slate-950"
                    }`}
                  >
                    {isActive ? "Open" : "Activate"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
