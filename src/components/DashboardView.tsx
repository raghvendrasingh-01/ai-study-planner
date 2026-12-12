import React, { useMemo, useState } from "react";
import {
  StudyPlan,
  StudyTask,
  Subject,
  UploadedPDF,
  addDaysISO,
  computeReadiness,
  daysBetween,
  rebalanceMissedTasks,
  todayISO,
} from "../utils/scheduler";
import {
  formatDateReadable,
  formatMinutesHuman,
  formatWeekdayShort,
} from "../utils/storage";
import { CalendarHeatmap } from "./CalendarHeatmap";
import {
  AlertTriangleIcon,
  CalendarIcon,
  ClockIcon,
  FlameIcon,
  RotateCcwIcon,
} from "./Icons";
import { PomodoroTimer } from "./PomodoroTimer";
import { SubjectPdfControl } from "./SubjectPdfControl";
import { TaskRow } from "./TaskRow";

interface DashboardViewProps {
  plan: StudyPlan;
  onUpdatePlan: (updater: (current: StudyPlan) => StudyPlan) => void;
  onRequireAuth: (message: string) => void;
}

type WorkspaceTab = "today" | "timeline" | "heatmap";

export const DashboardView: React.FC<DashboardViewProps> = ({
  plan,
  onUpdatePlan,
  onRequireAuth,
}) => {
  const today = todayISO();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("today");
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    plan.subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [plan.subjects]);

  const focusedTask = useMemo(
    () => plan.tasks.find((t) => t.id === focusedTaskId) || null,
    [plan.tasks, focusedTaskId]
  );

  const daysLeft = useMemo(() => daysBetween(today, plan.examDate), [today, plan.examDate]);
  const readiness = useMemo(() => computeReadiness(plan), [plan]);

  const completedTasksCount = useMemo(
    () => plan.tasks.filter((t) => t.completed).length,
    [plan.tasks]
  );

  const todaysTasks = useMemo(
    () => plan.tasks.filter((t) => t.date === today),
    [plan.tasks, today]
  );

  const todaysLoad = useMemo(() => {
    const scheduled = todaysTasks.reduce((sum, t) => sum + t.duration, 0);
    const done = todaysTasks
      .filter((t) => t.completed)
      .reduce((sum, t) => sum + t.duration, 0);
    return { scheduled, done };
  }, [todaysTasks]);

  const overdueTasks = useMemo(
    () => plan.tasks.filter((t) => !t.completed && (t.date < today || t.skipped)),
    [plan.tasks, today]
  );

  const sevenDayGroups = useMemo(() => {
    const days: Array<{ date: string; tasks: StudyTask[] }> = [];
    for (let i = 0; i < 7; i++) {
      const iso = addDaysISO(today, i);
      days.push({
        date: iso,
        tasks: plan.tasks.filter((t) => t.date === iso),
      });
    }
    return days;
  }, [plan.tasks, today]);

  const subjectMastery = useMemo(() => {
    return plan.subjects.map((subject) => {
      const subTasks = plan.tasks.filter((t) => t.subjectId === subject.id);
      const learnTasks = subTasks.filter((t) => t.type === "learn");
      const revTasks = subTasks.filter((t) => t.type === "revision");
      const learnDone = learnTasks.filter((t) => t.completed).length;
      const revDone = revTasks.filter((t) => t.completed).length;
      const totalDone = learnDone + revDone;
      const pct = subTasks.length > 0 ? Math.round((totalDone / subTasks.length) * 100) : 0;

      return {
        subject,
        learnDone,
        learnTotal: learnTasks.length,
        revDone,
        revTotal: revTasks.length,
        pct,
      };
    });
  }, [plan.subjects, plan.tasks]);

  const handleToggleComplete = (taskId: string) => {
    onUpdatePlan((current) => {
      const target = current.tasks.find((t) => t.id === taskId);
      if (!target) return current;
      const nextCompleted = !target.completed;
      const updatedTasks = current.tasks.map((t) =>
        t.id === taskId ? { ...t, completed: nextCompleted, skipped: false } : t
      );

      let nextStreak = current.streak;
      let nextLastStudyDate = current.lastStudyDate;
      if (nextCompleted && current.lastStudyDate !== today) {
        const yesterday = addDaysISO(today, -1);
        nextStreak = current.lastStudyDate === yesterday ? current.streak + 1 : 1;
        nextLastStudyDate = today;
      }

      return {
        ...current,
        tasks: updatedTasks,
        streak: nextStreak,
        lastStudyDate: nextLastStudyDate,
      };
    });
  };

  const handleSkipTask = (taskId: string) => {
    onUpdatePlan((current) => ({
      ...current,
      tasks: current.tasks.map((t) =>
        t.id === taskId ? { ...t, skipped: true, completed: false } : t
      ),
    }));
  };

  const handleRebalance = () => {
    onUpdatePlan((current) => ({
      ...current,
      tasks: rebalanceMissedTasks(current),
    }));
  };

  const handleSubjectPdfChange = (subjectId: string, pdf: UploadedPDF | undefined) => {
    onUpdatePlan((current) => ({
      ...current,
      subjects: current.subjects.map((s) =>
        s.id === subjectId ? { ...s, syllabusPdf: pdf } : s
      ),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5">
          <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400">
            <span>Exam Countdown</span>
            <CalendarIcon className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-3xl font-bold text-[#18181B] dark:text-[#F8FAFC]">
              {daysLeft}
            </span>
            <span className="text-xs font-mono uppercase text-[#71717A] dark:text-slate-400">
              {daysLeft === 1 ? "day left" : "days left"}
            </span>
          </div>
          <p className="text-xs text-[#71717A] dark:text-slate-400 mt-2 font-mono tabular-nums">
            Exam: {formatDateReadable(plan.examDate)} ({plan.examDate})
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5">
          <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400">
            <span>Readiness Score</span>
            <span className="font-mono tabular-nums text-[#059669] dark:text-[#34D399] font-semibold">
              {readiness}%
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-3xl font-bold text-[#18181B] dark:text-[#F8FAFC]">
              {readiness}%
            </span>
            <span className="text-xs font-mono text-[#059669] dark:text-[#34D399]">
              weighted mastery
            </span>
          </div>
          <div className="mt-3 h-2 w-full rounded-full bg-[#FAF8F5] dark:bg-slate-900 overflow-hidden border border-[#E7E5E4] dark:border-slate-700">
            <div
              className="h-full rounded-full bg-[#059669] dark:bg-[#34D399] transition-all duration-500"
              style={{ width: `${readiness}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5">
          <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400">
            <span>Study Streak</span>
            <FlameIcon className="w-4 h-4 text-[#E11D48] dark:text-rose-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-3xl font-bold text-[#18181B] dark:text-[#F8FAFC]">
              {plan.streak}
            </span>
            <span className="text-xs font-mono uppercase text-[#71717A] dark:text-slate-400">
              {plan.streak === 1 ? "day" : "days"}
            </span>
          </div>
          <p className="text-xs font-mono tabular-nums text-[#71717A] dark:text-slate-400 mt-2">
            {completedTasksCount} / {plan.tasks.length} missions cleared
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5">
          <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400">
            <span>Today&apos;s Load</span>
            <ClockIcon className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-3xl font-bold text-[#18181B] dark:text-[#F8FAFC]">
              {formatMinutesHuman(todaysLoad.done)}
            </span>
            <span className="text-xs font-mono tabular-nums text-[#71717A] dark:text-slate-400">
              / {formatMinutesHuman(todaysLoad.scheduled)}
            </span>
          </div>
          <p className="text-xs font-mono tabular-nums text-[#71717A] dark:text-slate-400 mt-2">
            {todaysTasks.filter((t) => t.completed).length} of {todaysTasks.length} blocks done today
          </p>
        </div>
      </div>

      {overdueTasks.length > 0 && (
        <div className="rounded-2xl bg-[#E11D48]/8 dark:bg-rose-950/35 border border-[#E11D48]/30 dark:border-rose-700/50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 rounded-xl bg-[#E11D48]/15 text-[#E11D48] dark:text-rose-400 shrink-0">
              <AlertTriangleIcon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#18181B] dark:text-[#F8FAFC]">
                {overdueTasks.length} {overdueTasks.length === 1 ? "mission" : "missions"} overdue or skipped
              </p>
              <p className="text-xs text-[#71717A] dark:text-slate-300">
                Redistribute missed blocks evenly into the lightest upcoming days before your exam.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRebalance}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold uppercase tracking-wider transition-colors shrink-0 shadow-sm"
          >
            <RotateCcwIcon className="w-3.5 h-3.5" />
            <span>Auto-Rebalance Schedule</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E7E5E4] dark:border-slate-700">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#4F46E5] dark:text-[#818CF8] font-semibold">
                Study Queue
              </p>
              <h2 className="text-lg font-bold text-[#18181B] dark:text-[#F8FAFC]">
                {plan.name}
              </h2>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 self-start">
              {(
                [
                  { id: "today", label: "Today's Missions" },
                  { id: "timeline", label: "7-Day Timeline" },
                  { id: "heatmap", label: "Calendar Heatmap" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    activeTab === tab.id
                      ? "bg-[#4F46E5] dark:bg-[#818CF8] text-white dark:text-slate-950 shadow-sm"
                      : "text-[#71717A] dark:text-slate-400 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5">
            {activeTab === "today" && (
              <div className="space-y-3">
                {todaysTasks.length === 0 ? (
                  <div className="rounded-xl bg-[#FAF8F5] dark:bg-slate-900/60 border border-dashed border-[#E7E5E4] dark:border-slate-700 py-10 px-4 text-center">
                    <p className="text-sm font-bold text-[#18181B] dark:text-[#F8FAFC]">
                      No missions queued for today
                    </p>
                    <p className="text-xs text-[#71717A] dark:text-slate-400 mt-1">
                      Check the 7-Day Timeline or Calendar Heatmap to preview upcoming sessions.
                    </p>
                  </div>
                ) : (
                  todaysTasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      subject={subjectMap.get(task.subjectId)}
                      isFocused={focusedTaskId === task.id}
                      onFocus={(t) => setFocusedTaskId(t.id)}
                      onToggleComplete={handleToggleComplete}
                      onSkip={handleSkipTask}
                    />
                  ))
                )}
              </div>
            )}

            {activeTab === "timeline" && (
              <div className="space-y-5">
                {sevenDayGroups.map((group) => {
                  const dayTotal = group.tasks.reduce((acc, t) => acc + t.duration, 0);
                  const isToday = group.date === today;

                  return (
                    <div key={group.date} className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-[#818CF8]">
                            {formatWeekdayShort(group.date)}
                          </span>
                          <span className="text-sm font-bold text-[#18181B] dark:text-[#F8FAFC]">
                            {formatDateReadable(group.date)}
                          </span>
                          {isToday && (
                            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] border border-[#4F46E5]/25">
                              Today
                            </span>
                          )}
                        </div>
                        <span className="font-mono tabular-nums text-xs text-[#71717A] dark:text-slate-400">
                          {group.tasks.length} blocks · {formatMinutesHuman(dayTotal)}
                        </span>
                      </div>

                      {group.tasks.length === 0 ? (
                        <div className="rounded-xl bg-[#FAF8F5] dark:bg-slate-900/50 border border-[#E7E5E4] dark:border-slate-700 px-4 py-3 text-xs text-[#71717A] dark:text-slate-400">
                          Buffer / rest day — no blocks scheduled.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {group.tasks.map((task) => (
                            <TaskRow
                              key={task.id}
                              task={task}
                              subject={subjectMap.get(task.subjectId)}
                              isFocused={focusedTaskId === task.id}
                              onFocus={(t) => setFocusedTaskId(t.id)}
                              onToggleComplete={handleToggleComplete}
                              onSkip={handleSkipTask}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === "heatmap" && (
              <CalendarHeatmap
                plan={plan}
                focusedTaskId={focusedTaskId}
                onFocusTask={(t) => setFocusedTaskId(t.id)}
                onToggleComplete={handleToggleComplete}
                onSkipTask={handleSkipTask}
              />
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <PomodoroTimer
            focusedTask={focusedTask}
            focusedSubject={focusedTask ? subjectMap.get(focusedTask.subjectId) : undefined}
            onCompleteTask={handleToggleComplete}
          />

          <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5 space-y-4">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#059669] dark:text-[#34D399] font-semibold">
                Curriculum Mastery
              </p>
              <h3 className="text-base font-bold text-[#18181B] dark:text-[#F8FAFC]">
                Subjects &amp; Syllabi
              </h3>
            </div>

            <div className="space-y-3.5">
              {subjectMastery.map(
                ({ subject, learnDone, learnTotal, revDone, revTotal, pct }) => {
                  const learnPct = learnTotal > 0 ? (learnDone / learnTotal) * 100 : 0;
                  const revPct = revTotal > 0 ? (revDone / revTotal) * 100 : 0;

                  return (
                    <div
                      key={subject.id}
                      className="rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: subject.color }}
                          />
                          <span className="text-sm font-semibold text-[#18181B] dark:text-[#F8FAFC] truncate">
                            {subject.name}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-xs font-bold text-[#4F46E5] dark:text-[#818CF8]">
                          {pct}%
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-[#4F46E5] dark:text-[#818CF8]">Learn</span>
                          <span className="text-[#71717A] dark:text-slate-400">
                            {learnDone}/{learnTotal}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#E7E5E4] dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#4F46E5] dark:bg-[#818CF8] transition-all duration-300"
                            style={{ width: `${learnPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-[#059669] dark:text-[#34D399]">Revision (1-3-7d)</span>
                          <span className="text-[#71717A] dark:text-slate-400">
                            {revDone}/{revTotal}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#E7E5E4] dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#059669] dark:bg-[#34D399] transition-all duration-300"
                            style={{ width: `${revPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-1 border-t border-[#E7E5E4] dark:border-slate-800">
                        <SubjectPdfControl
                          subjectId={subject.id}
                          syllabusPdf={subject.syllabusPdf}
                          onChangePdf={(pdf) => handleSubjectPdfChange(subject.id, pdf)}
                          onRequireAuth={onRequireAuth}
                          compact
                        />
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
