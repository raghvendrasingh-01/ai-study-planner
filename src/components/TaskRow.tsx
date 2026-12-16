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
  index?: number;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  subject,
  isFocused,
  onFocus,
  onToggleComplete,
  onSkip,
  showDateBadge = false,
  index,
}) => {
  const subjectColor = subject?.color || "#8a5a00";
  const isLearn = task.type === "learn";
  const badgeText = isLearn ? "Learn" : `Rev ${task.reviewStage ?? 1}`;

  return (
    <div
      className={`group relative rounded-plate border px-3 py-3.5 transition-colors sm:px-4 ${
        isFocused
          ? "border-signal/40 bg-signal/[0.06]"
          : task.completed
          ? "border-transparent bg-paper/30"
          : "border-transparent hover:border-line hover:bg-paper/40"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-3 left-0 w-[2px] rounded-full ${isFocused ? "opacity-100" : "opacity-70"}`}
        style={{ backgroundColor: subjectColor }}
      />

      <div className="flex flex-col gap-3 pl-2 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            onClick={() => onToggleComplete(task.id)}
            aria-label={task.completed ? "Mark mission incomplete" : "Mark mission complete"}
            aria-pressed={task.completed}
            className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${
              task.completed
                ? "border-transparent bg-signal text-ink-fixed"
                : "border-line bg-paper/60 text-transparent hover:border-signal-deep/60 hover:bg-signal/20"
            }`}
          >
            <CheckIcon className="h-3 w-3" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {typeof index === "number" && (
                <span className="font-mono text-[9px] tracking-[0.04em] text-muted">
                  {String(index).padStart(2, "0")}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 font-sans text-[10px] font-semibold ${
                  isLearn ? "text-cobalt" : "text-teal"
                }`}
              >
                <span
                  className={`h-1 w-1 rounded-full ${isLearn ? "bg-cobalt" : "bg-teal"}`}
                  aria-hidden="true"
                />
                {badgeText}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: subjectColor }}
                  aria-hidden="true"
                />
                <span className="truncate">{subject?.name ?? "General"}</span>
              </span>
              {task.skipped && !task.completed && (
                <span className="rounded-lens bg-ember/10 px-1.5 py-0.5 font-sans text-[9px] font-semibold text-ember">
                  Skipped
                </span>
              )}
              {showDateBadge && (
                <span className="font-mono text-[9px] text-muted tabular-nums">{task.date}</span>
              )}
            </div>

            <p
              className={`mt-1.5 break-words text-[15px] font-medium leading-snug ${
                task.completed ? "text-muted line-through decoration-line" : "text-ink"
              }`}
            >
              {task.topic}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 pl-8 sm:justify-end sm:pl-0">
          <span className="inline-flex min-w-[46px] items-baseline justify-end gap-0.5 font-mono text-[13px] font-medium text-ink tabular-nums">
            {task.duration}
            <span className="text-[9px] font-normal text-muted">m</span>
          </span>

          {!task.completed && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onFocus(task)}
                aria-pressed={isFocused}
                className={`inline-flex items-center gap-1.5 rounded-plate border px-2.5 py-1.5 font-sans text-[10px] font-semibold transition-colors ${
                  isFocused
                    ? "border-transparent bg-signal text-ink-fixed"
                    : "border-line bg-paper/40 text-ink hover:border-ink/50"
                }`}
              >
                <TargetIcon className="h-3 w-3" />
                <span className="hidden xs:inline">{isFocused ? "Focused" : "Focus"}</span>
              </button>

              <button
                type="button"
                onClick={() => onSkip(task.id)}
                title="Skip for now"
                aria-label={`Skip ${task.topic}`}
                className="grid h-7 w-7 place-items-center rounded-plate border border-transparent text-muted opacity-100 transition-all hover:border-line hover:text-ember sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              >
                <SkipForwardIcon className="h-3 w-3" />
              </button>
            </div>
          )}

          {task.completed && (
            <span className="inline-flex items-center gap-1.5 rounded-lens bg-teal/10 px-2 py-1 font-sans text-[10px] font-semibold text-teal">
              <CheckIcon className="h-2.5 w-2.5" />
              Cleared
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
