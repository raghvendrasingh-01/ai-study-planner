import React from "react";
import { StudyTask, Subject } from "../utils/scheduler";
import { CheckIcon, SkipForwardIcon, TargetIcon } from "./Icons";

interface TaskRowProps {
  task: StudyTask;
  subject?: Subject;
  isFocused: boolean;
  onFocus: (task: StudyTask) => void;
  onToggleComplete: (taskId: string) => void;
  onSkip: (taskId: string) => void;
  showDateBadge?: boolean;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  subject,
  isFocused,
  onFocus,
  onToggleComplete,
  onSkip,
  showDateBadge = false,
}) => {
  const subjectColor = subject?.color || "#4F46E5";
  const isLearn = task.type === "learn";
  const badgeText = isLearn ? "LEARN" : `REV #${task.reviewStage ?? 1}`;

  return (
    <div
      className={`group relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl px-4 py-3.5 border transition-all duration-150 ${
        isFocused
          ? "bg-[#4F46E5]/5 dark:bg-[#818CF8]/10 border-[#4F46E5] dark:border-[#818CF8] shadow-sm"
          : task.completed
          ? "bg-[#FAF8F5] dark:bg-slate-900/50 border-[#E7E5E4] dark:border-slate-800 opacity-65"
          : "bg-white dark:bg-[#1E293B] border-[#E7E5E4] dark:border-slate-700 hover:border-[#4F46E5]/45 dark:hover:border-[#818CF8]/45"
      }`}
    >
      <div
        className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full"
        style={{ backgroundColor: subjectColor }}
      />

      <div className="flex items-start sm:items-center gap-3.5 pl-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onToggleComplete(task.id)}
          aria-label={task.completed ? "Mark task incomplete" : "Mark task complete"}
          className={`mt-0.5 sm:mt-0 w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
            task.completed
              ? "bg-[#059669] dark:bg-[#34D399] border-[#059669] dark:border-[#34D399] text-white dark:text-slate-950"
              : "bg-[#FAF8F5] dark:bg-slate-900 border-[#E7E5E4] dark:border-slate-600 hover:border-[#059669] dark:hover:border-[#34D399]"
          }`}
        >
          {task.completed && <CheckIcon className="w-3.5 h-3.5" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span
              className={`text-[10px] font-mono font-semibold tracking-wider uppercase px-2 py-0.5 rounded border ${
                isLearn
                  ? "bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] border-[#4F46E5]/25 dark:border-[#818CF8]/30"
                  : "bg-[#059669]/10 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] border-[#059669]/25 dark:border-[#34D399]/30"
              }`}
            >
              {badgeText}
            </span>
            <span className="text-xs text-[#71717A] dark:text-slate-400 truncate font-medium">
              {subject?.name ?? "General"}
            </span>
            {showDateBadge && (
              <span className="text-[11px] font-mono tabular-nums text-[#71717A] dark:text-slate-300 bg-[#FAF8F5] dark:bg-slate-900 px-1.5 py-0.5 rounded border border-[#E7E5E4] dark:border-slate-700">
                {task.date}
              </span>
            )}
            {task.skipped && !task.completed && (
              <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#E11D48]/10 text-[#E11D48] dark:text-rose-400 border border-[#E11D48]/25">
                SKIPPED
              </span>
            )}
          </div>
          <p
            className={`text-sm font-medium leading-snug break-words ${
              task.completed
                ? "line-through text-[#71717A] dark:text-slate-400"
                : "text-[#18181B] dark:text-[#F8FAFC]"
            }`}
          >
            {task.topic}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pl-2.5 sm:pl-0 shrink-0">
        <span className="font-mono tabular-nums text-xs text-[#71717A] dark:text-slate-300 bg-[#FAF8F5] dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-[#E7E5E4] dark:border-slate-700">
          {task.duration}m
        </span>

        {!task.completed && (
          <>
            <button
              type="button"
              onClick={() => onFocus(task)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                isFocused
                  ? "bg-[#4F46E5] dark:bg-[#818CF8] text-white dark:text-slate-950 border-[#4F46E5] dark:border-[#818CF8] font-semibold"
                  : "bg-[#FAF8F5] dark:bg-slate-900 text-[#18181B] dark:text-[#F8FAFC] border-[#E7E5E4] dark:border-slate-700 hover:border-[#4F46E5] dark:hover:border-[#818CF8] hover:text-[#4F46E5] dark:hover:text-[#818CF8]"
              }`}
            >
              <TargetIcon className="w-3.5 h-3.5" />
              <span>{isFocused ? "Focused" : "Focus"}</span>
            </button>

            <button
              type="button"
              onClick={() => onSkip(task.id)}
              title="Skip for now"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#FAF8F5] dark:bg-slate-900 text-[#71717A] dark:text-slate-400 border border-[#E7E5E4] dark:border-slate-700 hover:text-[#E11D48] dark:hover:text-rose-400 hover:border-[#E11D48]/40 transition-colors"
            >
              <SkipForwardIcon className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Skip</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onToggleComplete(task.id)}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            task.completed
              ? "bg-[#059669]/12 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] border-[#059669]/35"
              : "bg-[#FAF8F5] dark:bg-slate-900 text-[#059669] dark:text-[#34D399] border-[#059669]/30 dark:border-[#34D399]/30 hover:bg-[#059669]/10"
          }`}
        >
          {task.completed ? "Done" : "Complete"}
        </button>
      </div>
    </div>
  );
};
