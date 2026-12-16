import React, { useEffect, useMemo, useState } from "react";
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
  CrossMark,
  Eyebrow,
  Meter,
  ProgressBar,
  SignalDot,
} from "./Editorial";
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  ClockIcon,
  FlameIcon,
  RotateCcwIcon,
  TargetIcon,
} from "./Icons";
import { PomodoroTimer } from "./PomodoroTimer";
import AnimatedContent from "./reactbits/AnimatedContent";
import Aurora from "./reactbits/Aurora";
import { SubjectPdfControl } from "./SubjectPdfControl";
import { TaskRow } from "./TaskRow";

interface DashboardViewProps {
  plan: StudyPlan;
  onUpdatePlan: (updater: (current: StudyPlan) => StudyPlan) => void;
  onRequireAuth: (message: string) => void;
}

type WorkspaceTab = "today" | "timeline" | "heatmap";

const TABS: Array<{ id: WorkspaceTab; label: string; short: string }> = [
  { id: "today", label: "Today's missions", short: "Today" },
  { id: "timeline", label: "7-day timeline", short: "7-day" },
  { id: "heatmap", label: "Calendar heatmap", short: "Heatmap" },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  plan,
  onUpdatePlan,
  onRequireAuth,
}) => {
  const today = todayISO();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("today");
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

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

  const todaysDoneCount = todaysTasks.filter((t) => t.completed).length;
  const todaysDonePct =
    todaysLoad.scheduled > 0 ? (todaysLoad.done / todaysLoad.scheduled) * 100 : 0;
  const readinessArc = 2 * Math.PI * 72;
  const readinessOffset = readinessArc * (1 - Math.min(100, Math.max(0, readiness)) / 100);

  const overdueTasks = useMemo(
    () => plan.tasks.filter((t) => !t.completed && (t.date < today || t.skipped)),
    [plan.tasks, today]
  );

  const nextTask = useMemo(
    () =>
      todaysTasks.find((t) => !t.completed) ||
      plan.tasks.find((t) => !t.completed && t.date >= today) ||
      null,
    [todaysTasks, plan.tasks, today]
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
      <section className="night-scope relative overflow-hidden rounded-panel border border-bone-fixed/10 bg-night text-bone-fixed shadow-[0_40px_110px_-60px_rgb(7_15_24/0.9)]">
        <div className="sky pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="starfield pointer-events-none absolute inset-0 opacity-80" aria-hidden="true" />
        <div className="sky-grid pointer-events-none absolute inset-0 opacity-30" aria-hidden="true" />
        {!reduceMotion && (
          <div className="pointer-events-none absolute inset-0 opacity-80">
            <Aurora
              colorStops={["#f0b64b", "#1e7a72", "#070f18"]}
              amplitude={1.05}
              blend={0.6}
              height={0.68}
              speed={0.38}
              scale={1.2}
              glow={0.7}
              brightness={0.9}
              layers={1}
              direction="bottom"
              mouseInteraction={false}
              intro
              opacity={0.35}
            />
          </div>
        )}
        <div className="noise-overlay pointer-events-none absolute inset-0" />
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bone-fixed/10 px-5 py-3.5 sm:px-7 lg:px-9">
            <Eyebrow className="flex min-w-0 flex-1 items-center gap-2 !text-bone-fixed/60">
              <SignalDot pulse />
              <span className="hidden shrink-0 sm:inline">Course in flight</span>
              <span className="hidden shrink-0 text-bone-fixed/20 sm:inline">/</span>
              <span className="truncate text-signal">{plan.name}</span>
            </Eyebrow>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-plate border border-bone-fixed/20 px-2 py-1 font-sans text-[9px] font-semibold uppercase tracking-[0.16em] text-bone-fixed/60">
                <span className="h-1 w-1 rounded-full bg-bone-fixed/50" aria-hidden="true" />
                Plan locked
              </span>
              <span className="hidden font-sans text-[10px] text-bone-fixed/55 sm:inline">
                Filed {formatDateReadable(plan.generatedAt)}
              </span>
            </div>
          </div>

          <div className="grid gap-9 px-5 py-8 sm:px-7 sm:py-10 lg:grid-cols-[1.08fr_0.92fr] lg:px-9 lg:py-12">
            <div className="relative min-w-0">
              <div
                className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 animate-spin-slow rounded-full border border-dashed border-bone-fixed/10"
                aria-hidden="true"
              >
                <span className="absolute -top-[3px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-signal/80 shadow-[0_0_10px_2px_rgb(var(--signal)/0.4)]" />
              </div>
              <div className="pointer-events-none absolute -left-6 -top-10 h-36 w-36 rounded-full border border-bone-fixed/[0.07]" aria-hidden="true" />

              <div className="relative flex items-start gap-4 sm:gap-6">
                <span className="block font-display text-[clamp(6rem,15vw,10.5rem)] font-light leading-[0.7] tracking-[-0.075em] text-bone-fixed">
                  {String(daysLeft).padStart(2, "0")}
                </span>
                <div className="pt-1.5">
                  <p className="font-sans text-[9px] font-semibold uppercase tracking-[0.32em] text-bone-fixed/55">
                    Days until
                  </p>
                  <p className="mt-2 max-w-[11rem] font-display text-[24px] italic leading-[1.02] text-signal">
                    {plan.subjects.length > 0 ? plan.subjects[0].name : "Exam day"}
                  </p>
                  <p className="mt-4 font-mono text-[10px] leading-relaxed tracking-[0.06em] text-bone-fixed/55">
                    Exam / {formatDateReadable(plan.examDate)}
                  </p>
                </div>
              </div>

              <h1 className="relative mt-6 max-w-xl font-display text-[clamp(2.4rem,4.6vw,3.9rem)] leading-[0.94] tracking-[-0.03em]">
                {daysLeft > 0 ? (
                  <>
                    The window is
                    <span className="mt-1 block text-[1.35em] italic leading-[0.82] text-signal">
                      open.
                    </span>
                  </>
                ) : (
                  <>
                    Exam day.
                    <span className="mt-1 block text-[1.35em] italic leading-[0.82] text-signal">
                      Go.
                    </span>
                  </>
                )}
              </h1>

              <p className="relative mt-5 max-w-md text-sm leading-relaxed text-bone-fixed/60">
                A plotted course through {plan.subjects.length}{" "}
                {plan.subjects.length === 1 ? "subject" : "subjects"} — {plan.tasks.length} scheduled
                {plan.tasks.length === 1 ? " block" : " blocks"}, with revision orbits and a focus chronometer.
              </p>

              <div className="relative mt-6 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-2 rounded-lens border border-bone-fixed/15 bg-bone-fixed/[0.04] px-3 py-1.5 font-sans text-[11px] text-bone-fixed/65">
                  <CalendarIcon className="h-3 w-3 text-signal" />
                  {plan.subjects.length} {plan.subjects.length === 1 ? "subject" : "subjects"}
                </span>
                <span className="inline-flex items-center gap-2 rounded-lens border border-bone-fixed/15 bg-bone-fixed/[0.04] px-3 py-1.5 font-sans text-[11px] text-bone-fixed/65">
                  <TargetIcon className="h-3 w-3 text-signal" />
                  {plan.tasks.length} {plan.tasks.length === 1 ? "block" : "blocks"}
                </span>
                <span className="inline-flex items-center gap-2 rounded-lens border border-bone-fixed/15 bg-bone-fixed/[0.04] px-3 py-1.5 font-sans text-[11px] text-bone-fixed/65">
                  <ClockIcon className="h-3 w-3 text-signal" />
                  {formatMinutesHuman(plan.dailyStudyTime)} / day
                </span>
              </div>
            </div>

            <div className="corner-ticks flex flex-col justify-between gap-6 rounded-panel border border-bone-fixed/15 bg-bone-fixed/[0.03] p-4 text-bone-fixed/25 backdrop-blur-[2px] sm:p-5">
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
                <div
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={readiness}
                  aria-label="Weighted readiness"
                  className="relative grid h-[188px] w-[188px] shrink-0 place-items-center"
                >
                  <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90">
                    <defs>
                      <linearGradient id="readiness-arc" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#f0b64b" />
                        <stop offset="100%" stopColor="#63d3ba" />
                      </linearGradient>
                    </defs>
                    {Array.from({ length: 44 }).map((_, i) => {
                      const angle = (i / 44) * Math.PI * 2 - Math.PI / 2;
                      const outer = 88;
                      const inner = i % 11 === 0 ? 76 : 81;
                      return (
                        <line
                          key={i}
                          x1={100 + Math.cos(angle) * inner}
                          y1={100 + Math.sin(angle) * inner}
                          x2={100 + Math.cos(angle) * outer}
                          y2={100 + Math.sin(angle) * outer}
                          stroke="rgb(243,238,225)"
                          strokeOpacity={0.22}
                          strokeWidth={i % 11 === 0 ? 1.5 : 1}
                        />
                      );
                    })}
                    <circle
                      cx="100"
                      cy="100"
                      r="72"
                      fill="none"
                      stroke="rgb(243,238,225)"
                      strokeOpacity={0.12}
                      strokeWidth="2"
                    />
                    <circle
                      cx="100"
                      cy="100"
                      r="72"
                      fill="none"
                      stroke="url(#readiness-arc)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={readinessArc}
                      strokeDashoffset={readinessOffset}
                      style={{ transition: "stroke-dashoffset 0.8s ease" }}
                    />
                  </svg>
                  <div className="relative text-center">
                    <p className="font-mono text-[38px] font-medium leading-none tabular-nums text-bone-fixed">
                      {String(readiness).padStart(2, "0")}
                      <span className="ml-0.5 text-sm text-bone-fixed/55">%</span>
                    </p>
                    <p className="mt-2 font-sans text-[9px] font-semibold uppercase tracking-[0.22em] text-bone-fixed/55">
                      Readiness
                    </p>
                  </div>
                </div>

                <div className="grid w-full grid-cols-3 gap-3 sm:grid-cols-1 sm:gap-4">
                  <div>
                    <p className="font-sans text-[9px] font-semibold uppercase tracking-[0.16em] text-bone-fixed/55">
                      Streak
                    </p>
                    <p className="mt-1 flex items-baseline gap-1.5 font-mono text-xl font-medium leading-none tabular-nums text-bone-fixed">
                      {String(plan.streak).padStart(2, "0")}
                      <FlameIcon className="h-3.5 w-3.5 self-center text-ember" />
                    </p>
                  </div>
                  <div>
                    <p className="font-sans text-[9px] font-semibold uppercase tracking-[0.16em] text-bone-fixed/55">
                      Cleared
                    </p>
                    <p className="mt-1 font-mono text-xl font-medium leading-none tabular-nums text-bone-fixed">
                      {String(completedTasksCount).padStart(2, "0")}
                      <span className="text-xs font-normal text-bone-fixed/55">
                        {" "}
                        / {String(plan.tasks.length).padStart(2, "0")}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="font-sans text-[9px] font-semibold uppercase tracking-[0.16em] text-bone-fixed/55">
                      Today
                    </p>
                    <p className="mt-1 font-mono text-xl font-medium leading-none tabular-nums text-bone-fixed">
                      {formatMinutesHuman(todaysLoad.done)}
                      <span className="text-xs font-normal text-bone-fixed/55">
                        {" "}
                        / {formatMinutesHuman(todaysLoad.scheduled)}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="font-sans text-[9px] font-semibold uppercase tracking-[0.18em] text-bone-fixed/55">
                    Revision cadence
                  </p>
                  <span className="font-mono text-[9px] text-bone-fixed/55">1 / 3 / 7</span>
                </div>
                <div className="relative mt-3 pb-1">
                  <div
                    className="absolute left-[3px] right-[3px] top-[3px] border-t border-dashed border-bone-fixed/20"
                    aria-hidden="true"
                  />
                  <div className="relative flex items-start justify-between">
                    {["day 1", "day 3", "day 7"].map((label, i) => (
                      <div key={label} className="flex flex-col items-start gap-2">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            i === 0 ? "bg-signal" : "bg-bone-fixed/40"
                          }`}
                        />
                        <span className="font-sans text-[9px] uppercase tracking-[0.14em] text-bone-fixed/55">
                          {label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-bone-fixed/10 px-5 py-3.5 sm:px-7 lg:px-9">
            <div className="flex min-w-0 items-center gap-2.5 font-sans text-[11px] text-bone-fixed/60">
              <CrossMark className="text-signal" />
              <span className="shrink-0">Next action /</span>
              <span className="truncate text-bone-fixed/80">
                {nextTask ? nextTask.topic : "Queue clear — open the archive."}
              </span>
            </div>
            <a
              href="#study-queue"
              className="inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold text-signal transition-colors hover:text-bone-fixed"
            >
              Open today&apos;s queue
              <ArrowUpRightIcon className="h-3 w-3" />
            </a>
          </div>
        </div>
      </section>

      {overdueTasks.length > 0 && (
        <AnimatedContent distance={14} duration={0.55} trigger="mount">
          <div className="corner-ticks flex flex-col gap-4 rounded-plate border border-ember/30 bg-ember/[0.065] px-4 py-4 text-ember/80 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ember/30 bg-ember/10 text-ember">
                <AlertTriangleIcon className="h-4 w-4" />
              </span>
              <div>
                <p className="font-sans text-[11px] font-semibold tracking-[0.01em] text-ember">
                  Schedule deviation — {String(overdueTasks.length).padStart(2, "0")}{" "}{overdueTasks.length === 1 ? "block" : "blocks"}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink/70">
                  Missed or skipped sessions stay on the chart. Redistribute them into the lightest
                  upcoming days before the exam window closes.
                </p>
              </div>
            </div>
            <button type="button" onClick={handleRebalance} className="btn btn-ember shrink-0">
              <RotateCcwIcon className="h-3.5 w-3.5" />
              Auto-rebalance
            </button>
          </div>
        </AnimatedContent>
      )}

      <AnimatedContent
        trigger="mount"
        distance={20}
        duration={0.7}
        stagger={0.08}
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
      >
        <div className="space-y-6 lg:col-span-8">
          <section id="study-queue" className="scroll-mt-32 overflow-hidden rounded-panel border border-line bg-surface">
          <div className="border-b border-line px-5 py-5 sm:px-6 sm:py-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Eyebrow className="flex items-center gap-2">
                  <CrossMark />
                  Study queue / {formatDateReadable(today)}
                </Eyebrow>
                <h2 className="mt-2 font-display text-[2.1rem] leading-none tracking-[-0.03em] sm:text-[2.45rem]">
                  Today&apos;s missions.
                </h2>
              </div>
              <div className="w-full sm:w-auto sm:min-w-[150px]">
                <div className="flex items-baseline justify-between gap-4 sm:block">
                  <p className="font-sans text-[10px] font-medium text-muted sm:text-right">
                    Queue load
                  </p>
                  <p className="font-mono text-[22px] font-medium leading-none tabular-nums sm:mt-1.5 sm:text-right">
                    {formatMinutesHuman(todaysLoad.done)}
                    <span className="text-[11px] font-normal text-muted">
                      {" "}
                      / {formatMinutesHuman(todaysLoad.scheduled)}
                    </span>
                  </p>
                </div>
                <ProgressBar className="mt-3" value={todaysDonePct} tone="signal" label="Today's progress" />
              </div>
            </div>

            <div className="mt-5 flex gap-1 overflow-x-auto rounded-lens border border-line bg-paper-deep/40 p-1">
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-pressed={active}
                    className={`flex shrink-0 items-center rounded-lens px-3.5 py-2 font-sans text-[11px] font-semibold tracking-[0.01em] transition-colors ${
                      active
                        ? "bg-signal text-ink-fixed"
                        : "text-muted hover:bg-surface/70 hover:text-ink"
                    }`}
                  >
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.short}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {activeTab === "today" && (
              <div className="divide-y divide-line/60">
                {todaysTasks.length === 0 ? (
                  <div className="rounded-plate border border-dashed border-line px-5 py-12 text-center">
                    <p className="font-display text-[2.1rem] italic leading-none text-muted">
                      Clear skies.
                    </p>
                    <p className="mx-auto mt-3 max-w-sm text-[13px] leading-relaxed text-muted">
                      No missions are queued for today. Preview the next seven days or inspect the
                      density plot to find your next block.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("timeline")}
                      className="btn btn-outline mt-5"
                    >
                      Open 7-day timeline
                      <ArrowUpRightIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  todaysTasks.map((task, index) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      subject={subjectMap.get(task.subjectId)}
                      isFocused={focusedTaskId === task.id}
                      onFocus={(t) => setFocusedTaskId(t.id)}
                      onToggleComplete={handleToggleComplete}
                      onSkip={handleSkipTask}
                      index={index + 1}
                    />
                  ))
                )}
              </div>
            )}

            {activeTab === "timeline" && (
              <div className="space-y-6">
                {sevenDayGroups.map((group) => {
                  const dayTotal = group.tasks.reduce((acc, t) => acc + t.duration, 0);
                  const isToday = group.date === today;

                  return (
                    <div key={group.date}>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
                        <div className="flex items-center gap-3">
                          <span
                            className={`grid h-9 w-9 place-items-center rounded-full font-mono text-[11px] font-medium uppercase ${
                              isToday
                                ? "bg-signal text-ink-fixed"
                                : "border border-line bg-paper/60 text-muted"
                            }`}
                          >
                            {formatWeekdayShort(group.date).slice(0, 2)}
                          </span>
                          <div>
                            <p className="text-[15px] font-semibold leading-none text-ink">
                              {formatDateReadable(group.date)}
                            </p>
                            <p className="mt-1.5 font-sans text-[10px] text-muted">
                              {isToday ? "Today — in flight" : group.date}
                            </p>
                          </div>
                          {isToday && (
                            <span className="hidden rounded-lens border border-signal/40 bg-signal/10 px-2 py-1 font-sans text-[9px] font-semibold text-signal-deep sm:inline">
                              {String(todaysDoneCount).padStart(2, "0")}/
                              {String(group.tasks.length).padStart(2, "0")} cleared
                            </span>
                          )}
                        </div>
                        <span className="font-sans text-[11px] text-muted tabular-nums">
                          {group.tasks.length} blocks / {formatMinutesHuman(dayTotal)}
                        </span>
                      </div>

                      {group.tasks.length === 0 ? (
                        <div className="flex items-center gap-2 rounded-plate border border-dashed border-line bg-paper/30 px-3 py-3 font-sans text-[11px] text-muted">
                          <SignalDot tone="ink" className="opacity-40" />
                          Buffer — rest day, no blocks scheduled
                        </div>
                      ) : (
                        <div className="divide-y divide-line/60">
                          {group.tasks.map((task, index) => (
                            <TaskRow
                              key={task.id}
                              task={task}
                              subject={subjectMap.get(task.subjectId)}
                              isFocused={focusedTaskId === task.id}
                              onFocus={(t) => setFocusedTaskId(t.id)}
                              onToggleComplete={handleToggleComplete}
                              onSkip={handleSkipTask}
                              index={index + 1}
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
          </section>

          <section className="overflow-hidden rounded-panel border border-line bg-surface">
            <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
              <div>
                <Eyebrow className="flex items-center gap-2">
                  <CrossMark />
                  Load forecast / 07 days
                </Eyebrow>
                <h3 className="mt-2 font-display text-[1.8rem] leading-none tracking-[-0.02em]">
                  Load ahead.
                </h3>
              </div>
              <div className="flex items-center gap-4 font-sans text-[10px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-signal" aria-hidden="true" /> Today
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-cobalt/60" aria-hidden="true" /> Queued
                </span>
              </div>
            </header>

            <div className="grid grid-cols-7 divide-x divide-line/50 border-b border-line/60">
              {sevenDayGroups.map((group) => {
                const dayTotal = group.tasks.reduce((acc, t) => acc + t.duration, 0);
                const doneTotal = group.tasks.filter((t) => t.completed).length;
                const isToday = group.date === today;
                const ratio = plan.dailyStudyTime > 0 ? dayTotal / plan.dailyStudyTime : 0;
                const barHeight =
                  dayTotal === 0 ? 2 : Math.max(6, Math.min(100, Math.round(ratio * 100)));
                const loadLabel =
                  dayTotal === 0
                    ? "Rest"
                    : dayTotal < 60
                    ? `${dayTotal}m`
                    : `${Math.floor(dayTotal / 60)}h${
                        dayTotal % 60 ? String(dayTotal % 60).padStart(2, "0") : ""
                      }`;

                return (
                  <div
                    key={group.date}
                    className={`relative flex min-w-0 flex-col px-1.5 pb-3 pt-4 sm:px-2.5 ${
                      isToday ? "bg-signal/[0.065]" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`font-sans text-[9px] font-semibold uppercase tracking-[0.12em] ${
                          isToday ? "text-signal-deep" : "text-muted"
                        }`}
                      >
                        {formatWeekdayShort(group.date).slice(0, 3)}
                      </span>
                      <span className="hidden font-mono text-[9px] text-muted tabular-nums xs:inline">
                        {group.date.slice(8)}
                      </span>
                    </div>
                    <div className="relative mt-3 flex h-12 items-end sm:h-16">
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 border-b border-line/80"
                      />
                      <div
                        className={`mx-auto w-full max-w-[26px] rounded-t-[2px] transition-[height] duration-500 ${
                          dayTotal === 0
                            ? "bg-line/70"
                            : ratio > 1
                            ? "bg-ember"
                            : isToday
                            ? "bg-signal shadow-[0_0_14px_rgb(var(--signal)/0.4)]"
                            : "bg-cobalt/55"
                        }`}
                        style={{ height: `${barHeight}%` }}
                        title={`${formatDateReadable(group.date)} — ${dayTotal} minutes`}
                      />
                    </div>
                    <p
                      className={`mt-2 truncate font-sans text-[10px] font-medium ${
                        dayTotal > 0 ? "text-ink" : "text-muted"
                      }`}
                    >
                      {loadLabel}
                    </p>
                    <p className="mt-0.5 hidden truncate font-mono text-[9px] text-muted xs:block">
                      {group.tasks.length > 0 ? `${doneTotal}/${group.tasks.length} done` : "Buffer"}
                    </p>
                  </div>
                );
              })}
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 sm:px-6">
              <span className="font-sans text-[11px] text-muted">
                {sevenDayGroups.reduce((acc, group) => acc + group.tasks.length, 0)} blocks /{" "}
                {formatMinutesHuman(
                  sevenDayGroups.reduce(
                    (acc, group) => acc + group.tasks.reduce((sum, t) => sum + t.duration, 0),
                    0
                  )
                )}{" "}
                planned
              </span>
              <button
                type="button"
                onClick={() => setActiveTab("timeline")}
                className="inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold text-signal-deep transition-colors hover:text-ink"
              >
                Open timeline
                <ArrowUpRightIcon className="h-3 w-3" />
              </button>
            </footer>
          </section>
        </div>

        <div className="space-y-6 xl:sticky xl:top-24 lg:col-span-4 lg:self-start">
          <PomodoroTimer
            focusedTask={focusedTask}
            focusedSubject={focusedTask ? subjectMap.get(focusedTask.subjectId) : undefined}
            onCompleteTask={handleToggleComplete}
          />
        </div>
      </AnimatedContent>

      <AnimatedContent distance={20} duration={0.7} trigger="mount">
        <section className="overflow-hidden rounded-panel border border-line bg-surface">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
            <div>
              <Eyebrow className="flex items-center gap-2">
                <CrossMark />
                Curriculum / mastery
              </Eyebrow>
              <h3 className="mt-2 font-display text-[1.8rem] leading-none tracking-[-0.02em]">
                Subjects &amp; readiness.
              </h3>
            </div>
            <span className="font-sans text-[11px] text-muted">
              {plan.subjects.length} {plan.subjects.length === 1 ? "subject" : "subjects"} /{" "}
              {plan.tasks.length} {plan.tasks.length === 1 ? "block" : "blocks"}
            </span>
          </div>

          <div className="grid grid-cols-1 bg-surface sm:grid-cols-2 xl:grid-cols-4">
            {subjectMastery.map(({ subject, learnDone, learnTotal, revDone, revTotal, pct }, idx) => {
              const learnPct = learnTotal > 0 ? (learnDone / learnTotal) * 100 : 0;
              const revPct = revTotal > 0 ? (revDone / revTotal) * 100 : 0;

              return (
                <div
                  key={subject.id}
                  className="group border-line/70 bg-surface px-5 py-5 transition-colors hover:bg-paper/40 sm:border-l sm:px-6 sm:py-6 sm:[&:nth-child(2n+1)]:border-l-0 sm:[&:nth-child(n+3)]:border-t xl:border-l xl:[&:nth-child(-n+4)]:border-t-0 xl:[&:nth-child(4n+1)]:border-l-0 xl:[&:nth-child(n+5)]:border-t"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 font-mono text-[9px] text-muted">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: subject.color }} />
                      Subject / {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={`font-mono text-lg font-medium tabular-nums ${
                        pct === 100 ? "text-teal" : "text-ink"
                      }`}
                    >
                      {String(pct).padStart(2, "0")}%
                    </span>
                  </div>

                  <p className="mt-3 truncate font-display text-[24px] leading-[1.05] tracking-[-0.02em] text-ink">
                    {subject.name}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <Meter
                      label="Learn"
                      value={`${learnDone}/${learnTotal}`}
                      percent={learnPct}
                      tone="cobalt"
                    />
                    <Meter
                      label="Rev 1–3–7"
                      value={`${revDone}/${revTotal}`}
                      percent={revPct}
                      tone="teal"
                    />
                  </div>

                  <div className="mt-4 border-t border-dashed border-line pt-3">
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
            })}
          </div>
        </section>
      </AnimatedContent>
    </div>
  );
};
