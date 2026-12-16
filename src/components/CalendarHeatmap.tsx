import React, { useMemo, useState } from "react";
import {
  StudyPlan,
  StudyTask,
  Subject,
  addDaysISO,
  daysBetween,
  todayISO,
} from "../utils/scheduler";
import { formatDateReadable, formatWeekdayShort } from "../utils/storage";
import { CrossMark, Eyebrow, SignalDot } from "./Editorial";
import { TaskRow } from "./TaskRow";

interface CalendarHeatmapProps {
  plan: StudyPlan;
  focusedTaskId: string | null;
  onFocusTask: (task: StudyTask) => void;
  onToggleComplete: (taskId: string) => void;
  onSkipTask: (taskId: string) => void;
}

export const CalendarHeatmap: React.FC<CalendarHeatmapProps> = ({
  plan,
  focusedTaskId,
  onFocusTask,
  onToggleComplete,
  onSkipTask,
}) => {
  const today = todayISO();
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    plan.subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [plan.subjects]);

  const calendarDays = useMemo(() => {
    const startDate = plan.generatedAt && plan.generatedAt < today ? plan.generatedAt : today;
    const endDate = plan.examDate > today ? plan.examDate : addDaysISO(today, 14);
    const total = Math.max(14, Math.min(90, daysBetween(startDate, endDate) + 1));
    const list: string[] = [];
    for (let i = 0; i < total; i++) {
      list.push(addDaysISO(startDate, i));
    }
    return list;
  }, [plan.generatedAt, plan.examDate, today]);

  const dayStats = useMemo(() => {
    const map = new Map<
      string,
      { totalMins: number; count: number; doneCount: number; tasks: StudyTask[] }
    >();
    plan.tasks.forEach((t) => {
      const entry = map.get(t.date) || {
        totalMins: 0,
        count: 0,
        doneCount: 0,
        tasks: [],
      };
      entry.totalMins += t.duration;
      if (t.completed) entry.doneCount += 1;
      entry.count += 1;
      entry.tasks.push(t);
      map.set(t.date, entry);
    });
    return map;
  }, [plan.tasks]);

  const selectedDayTasks = dayStats.get(selectedDate)?.tasks ?? [];
  const selectedDayMins = selectedDayTasks.reduce((acc, t) => acc + t.duration, 0);

  const getCellStyle = (iso: string) => {
    if (iso === selectedDate) {
      return "border-signal/70 bg-night text-bone-fixed shadow-[0_0_0_1px_rgb(var(--signal)/0.35)]";
    }
    const stat = dayStats.get(iso);
    if (!stat || stat.totalMins === 0) {
      return "border-line/70 bg-paper/40 text-muted hover:border-ink/40";
    }
    const ratio = stat.totalMins / Math.max(60, plan.dailyStudyTime);
    const allDone = stat.doneCount === stat.count && stat.count > 0;
    if (allDone) {
      return "border-teal/40 bg-teal/15 text-ink hover:border-teal/70";
    }
    if (ratio >= 0.85) {
      return "border-cobalt/50 bg-cobalt/15 text-ink hover:border-cobalt";
    }
    if (ratio >= 0.45) {
      return "border-cobalt/30 bg-cobalt/[0.07] text-ink hover:border-cobalt/60";
    }
    return "border-line bg-surface text-ink hover:border-ink/50";
  };

  const selectedDone = selectedDayTasks.filter((t) => t.completed).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Eyebrow className="flex items-center gap-2">
            <CrossMark />
            Density plot / {plan.generatedAt} → {plan.examDate}
          </Eyebrow>
          <h3 className="mt-2 font-display text-[1.7rem] leading-none tracking-[-0.02em]">
            Study density.
          </h3>
          <p className="mt-2 text-[13px] text-muted">
            Select any date tile to inspect and clear that day&apos;s blocks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-sans text-[10px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] border border-line bg-paper/40" />
            Rest
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] border border-cobalt/30 bg-cobalt/[0.07]" />
            Moderate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] border border-cobalt/50 bg-cobalt/15" />
            Peak
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] border border-teal/40 bg-teal/20" />
            Cleared
          </span>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5 xs:grid-cols-7 sm:grid-cols-9 md:grid-cols-10">
        {calendarDays.map((iso) => {
          const stat = dayStats.get(iso);
          const isSelected = iso === selectedDate;
          const isToday = iso === today;
          const isExam = iso === plan.examDate;
          const dayNum = iso.slice(8);

          return (
            <button
              key={iso}
              type="button"
              onClick={() => setSelectedDate(iso)}
              aria-label={`${formatDateReadable(iso)}, ${stat ? `${stat.totalMins} minutes` : "rest day"}`}
              aria-pressed={isSelected}
              className={`relative flex min-h-[62px] flex-col items-start justify-between rounded-plate border p-2 text-left transition-colors ${getCellStyle(
                iso
              )}`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="font-mono text-[11px] font-medium leading-none tabular-nums">
                  {dayNum}
                </span>
                {isExam ? (
                  <span className="rounded-[2px] bg-ember px-1 font-sans text-[8px] font-bold uppercase leading-[14px] text-bone-fixed dark:text-ink-fixed">
                    E
                  </span>
                ) : isToday ? (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? "bg-signal" : "bg-signal shadow-[0_0_6px_rgb(var(--signal)/0.6)]"
                    }`}
                    aria-hidden="true"
                  />
                ) : (
                  <span className="font-sans text-[8px] uppercase opacity-40">
                    {formatWeekdayShort(iso).slice(0, 1)}
                  </span>
                )}
              </div>
              <div className="w-full">
                <span
                  className={`block font-mono text-[10px] tabular-nums ${
                    isSelected ? "text-bone-fixed/70" : "opacity-75"
                  }`}
                >
                  {stat ? `${stat.totalMins}m` : "0m"}
                </span>
                {stat && stat.count > 0 && (
                  <span className="mt-1 flex gap-0.5">
                    {stat.tasks.slice(0, 4).map((task) => (
                      <span
                        key={task.id}
                        className={`h-0.5 flex-1 rounded-full ${
                          task.completed
                            ? isSelected
                              ? "bg-signal"
                              : "bg-teal"
                            : isSelected
                            ? "bg-bone-fixed/30"
                            : "bg-line"
                        }`}
                      />
                    ))}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="border-t border-line pt-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-[1.9rem] leading-none tracking-[-0.02em]">
                {formatDateReadable(selectedDate)}
              </span>
              <span className="font-sans text-[10px] text-muted">
                {formatWeekdayShort(selectedDate)} / {selectedDate}
              </span>
              {selectedDate === today && (
                <span className="rounded-lens bg-signal/15 px-2 py-0.5 font-sans text-[9px] font-semibold text-signal-deep">
                  Today
                </span>
              )}
              {selectedDate === plan.examDate && (
                <span className="rounded-lens bg-ember/10 px-2 py-0.5 font-sans text-[9px] font-semibold text-ember">
                  Exam day
                </span>
              )}
            </div>
            <p className="mt-2 flex items-center gap-2 font-sans text-[11px] text-muted">
              <SignalDot tone={selectedDone === selectedDayTasks.length && selectedDayTasks.length > 0 ? "signal" : "cobalt"} />
              {selectedDayTasks.length} missions / {selectedDayMins}m scheduled / {selectedDone}{" "}
              cleared
            </p>
          </div>
          <span className="font-sans text-[10px] text-muted">
            {dayStats.size} active days of {calendarDays.length} plotted
          </span>
        </div>

        {selectedDayTasks.length === 0 ? (
          <div className="rounded-plate border border-dashed border-line px-4 py-8 text-center font-sans text-[11px] text-muted">
            No missions scheduled on {formatDateReadable(selectedDate)}.
          </div>
        ) : (
          <div className="space-y-2">
            {selectedDayTasks.map((task, index) => (
              <TaskRow
                key={task.id}
                task={task}
                subject={subjectMap.get(task.subjectId)}
                isFocused={focusedTaskId === task.id}
                onFocus={onFocusTask}
                onToggleComplete={onToggleComplete}
                onSkip={onSkipTask}
                index={index + 1}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
