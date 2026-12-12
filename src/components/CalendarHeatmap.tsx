import React, { useMemo, useState } from "react";
import {
  StudyPlan,
  StudyTask,
  Subject,
  addDaysISO,
  daysBetween,
  todayISO,
} from "../utils/scheduler";
import { formatDateReadable } from "../utils/storage";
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

  const getCellStyle = (iso: string) => {
    const stat = dayStats.get(iso);
    if (!stat || stat.totalMins === 0) {
      return "bg-[#FAF8F5] dark:bg-slate-900 border-[#E7E5E4] dark:border-slate-800 text-[#71717A] dark:text-slate-500";
    }
    const ratio = stat.totalMins / Math.max(60, plan.dailyStudyTime);
    const allDone = stat.doneCount === stat.count && stat.count > 0;
    if (allDone) {
      return "bg-[#059669]/15 dark:bg-[#34D399]/20 border-[#059669]/45 dark:border-[#34D399]/50 text-[#059669] dark:text-[#34D399]";
    }
    if (ratio >= 0.85) {
      return "bg-[#4F46E5]/20 dark:bg-[#818CF8]/25 border-[#4F46E5]/50 dark:border-[#818CF8]/55 text-[#18181B] dark:text-[#F8FAFC]";
    }
    if (ratio >= 0.45) {
      return "bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 border-[#4F46E5]/30 dark:border-[#818CF8]/35 text-[#18181B] dark:text-[#F8FAFC]";
    }
    return "bg-indigo-50/70 dark:bg-slate-800 border-[#E7E5E4] dark:border-slate-700 text-[#18181B] dark:text-[#F8FAFC]";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-[#18181B] dark:text-[#F8FAFC]">
            Study Density Heatmap
          </h4>
          <p className="text-xs text-[#71717A] dark:text-slate-400">
            Click any date tile to view and complete that day&apos;s blocks.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-[#71717A] dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700" />
            Rest
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#4F46E5]/12 dark:bg-[#818CF8]/15 border border-[#4F46E5]/30" />
            Moderate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#4F46E5]/25 dark:bg-[#818CF8]/30 border border-[#4F46E5]/55" />
            Peak
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#059669]/20 dark:bg-[#34D399]/25 border border-[#059669]/50" />
            Cleared
          </span>
        </div>
      </div>

      <div className="grid grid-cols-5 xs:grid-cols-7 sm:grid-cols-9 md:grid-cols-10 gap-2">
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
              className={`relative flex flex-col items-start justify-between p-2 rounded-xl border text-left transition-all min-h-[58px] ${getCellStyle(
                iso
              )} ${
                isSelected
                  ? "ring-2 ring-[#4F46E5] dark:ring-[#818CF8] ring-offset-2 ring-offset-white dark:ring-offset-[#1E293B]"
                  : "hover:border-[#4F46E5]/50 dark:hover:border-[#818CF8]/50"
              }`}
            >
              <div className="w-full flex items-center justify-between">
                <span className="font-mono tabular-nums text-[11px] font-semibold">
                  {dayNum}
                </span>
                {isExam ? (
                  <span className="text-[9px] font-mono uppercase px-1 rounded bg-[#E11D48]/15 text-[#E11D48] dark:text-rose-300">
                    Exam
                  </span>
                ) : isToday ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] dark:bg-[#818CF8]" />
                ) : null}
              </div>
              <span className="font-mono tabular-nums text-[10px] opacity-80 mt-1">
                {stat ? `${stat.totalMins}m` : "0m"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="pt-4 border-t border-[#E7E5E4] dark:border-slate-700">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-[#18181B] dark:text-[#F8FAFC]">
              {formatDateReadable(selectedDate)}
            </span>
            <span className="font-mono text-xs text-[#71717A] dark:text-slate-400">
              ({selectedDate})
            </span>
            {selectedDate === today && (
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] border border-[#4F46E5]/25">
                Today
              </span>
            )}
            {selectedDate === plan.examDate && (
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#E11D48]/10 text-[#E11D48] dark:text-rose-300 border border-[#E11D48]/25">
                Exam Day
              </span>
            )}
          </div>
          <span className="font-mono tabular-nums text-xs text-[#71717A] dark:text-slate-400">
            {selectedDayTasks.length} {selectedDayTasks.length === 1 ? "mission" : "missions"}
          </span>
        </div>

        {selectedDayTasks.length === 0 ? (
          <div className="rounded-xl bg-[#FAF8F5] dark:bg-slate-900/60 border border-[#E7E5E4] dark:border-slate-700 py-6 text-center text-xs text-[#71717A] dark:text-slate-400">
            No missions scheduled on {formatDateReadable(selectedDate)}.
          </div>
        ) : (
          <div className="space-y-2.5">
            {selectedDayTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                subject={subjectMap.get(task.subjectId)}
                isFocused={focusedTaskId === task.id}
                onFocus={onFocusTask}
                onToggleComplete={onToggleComplete}
                onSkip={onSkipTask}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
