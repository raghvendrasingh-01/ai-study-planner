import React, { useState } from "react";
import { StudyPlan, computeReadiness, daysBetween, todayISO } from "../utils/scheduler";
import { formatDateReadable, formatMinutesHuman } from "../utils/storage";
import { Eyebrow, ProgressBar, SignalDot, StatusStamp } from "./Editorial";
import { ArrowUpRightIcon, PlusIcon, SparklesIcon, TrashIcon } from "./Icons";
import SplitText from "./reactbits/SplitText";
import SpotlightCard from "./reactbits/SpotlightCard";

interface SavedPlansViewProps {
  plans: StudyPlan[];
  activePlanId: string | null;
  onSelectPlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  onNewPlan: () => void;
  onLoadSamplePlan: () => void;
}

const cardSurface = {
  "--spotlight-card-surface": "rgb(var(--surface))",
  "--spotlight-card-shadow": "none",
} as React.CSSProperties;

export const SavedPlansView: React.FC<SavedPlansViewProps> = ({
  plans,
  activePlanId,
  onSelectPlan,
  onDeletePlan,
  onNewPlan,
  onLoadSamplePlan,
}) => {
  const today = todayISO();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const activePlan = plans.find((p) => p.id === activePlanId) || plans[0] || null;
  const meanReadiness =
    plans.length > 0
      ? Math.round(plans.reduce((sum, p) => sum + computeReadiness(p), 0) / plans.length)
      : 0;

  const ghostSpanClass =
    plans.length % 3 === 1
      ? plans.length % 2 === 0
        ? "md:col-span-2 xl:col-span-2"
        : "xl:col-span-2"
      : plans.length % 2 === 0
      ? "md:col-span-2 xl:col-span-1"
      : "";

  return (
    <div className="space-y-7">
      <section className="border-b border-line pb-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(3.2rem,6.4vw,5.2rem)] leading-[0.85] tracking-[-0.04em]">
              <SplitText
                text="The archive."
                tag="span"
                splitType="chars"
                effect="rise"
                delay={24}
                duration={1.05}
                trigger="load"
                textAlign="left"
                className="block !overflow-visible"
              />
              <span className="mt-1 block italic text-signal-deep">Every course on file.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted">
              Each course stays on the chart — exam date, subject ledger, readiness and the full
              session history. Activate one to return to its observatory.
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 sm:flex-row lg:flex-col lg:items-end">
            <button type="button" onClick={onNewPlan} className="btn btn-primary">
              <PlusIcon className="h-4 w-4" />
              New course
            </button>
            <button type="button" onClick={onLoadSamplePlan} className="btn btn-outline">
              <SparklesIcon className="h-4 w-4" />
              Load sample course
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-plate border border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <Eyebrow>Courses on record</Eyebrow>
          <p className="mt-2 font-mono text-2xl font-medium leading-none tabular-nums">
            {String(plans.length).padStart(2, "0")}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <Eyebrow>Active course</Eyebrow>
          <p className="mt-2 truncate font-display text-xl italic leading-none text-ink">
            {activePlan?.name ?? "None selected"}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <Eyebrow>Mean readiness</Eyebrow>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="font-mono text-2xl font-medium leading-none tabular-nums">
              {String(meanReadiness).padStart(2, "0")}
              <span className="ml-0.5 text-sm font-normal text-muted">%</span>
            </p>
            <ProgressBar value={meanReadiness} tone="signal" className="mb-1 max-w-[90px]" label="Mean readiness" />
          </div>
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="rounded-plate border border-dashed border-line bg-surface/60 px-5 py-16 text-center">
          <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
            Chart 000
          </p>
          <p className="mt-3 font-display text-[2.6rem] italic leading-none text-muted sm:text-[3.2rem]">
            An empty sky.
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
            Chart a course from your own syllabus, or load the four-subject B.Tech CSE sample to
            inspect a full plan.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button type="button" onClick={onLoadSamplePlan} className="btn btn-primary">
              <SparklesIcon className="h-4 w-4" />
              Load sample course
            </button>
            <button type="button" onClick={onNewPlan} className="btn btn-outline">
              <PlusIcon className="h-4 w-4" />
              Chart a course
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((p, index) => {
            const isActive = p.id === activePlanId;
            const readiness = computeReadiness(p);
            const daysLeft = daysBetween(today, p.examDate);
            const completed = p.tasks.filter((t) => t.completed).length;

            return (
              <SpotlightCard
                key={p.id}
                theme="light"
                spotlightColor={isActive ? "#f0b64b" : "#85a7ff"}
                intensity={isActive ? 0.12 : 0.07}
                spotlightSize={320}
                className="!rounded-plate !p-0 transition-transform duration-200 hover:-translate-y-0.5"
                style={{
                  ...cardSurface,
                  "--spotlight-card-border": isActive
                    ? "rgb(var(--signal))"
                    : "rgb(var(--line))",
                  boxShadow: isActive
                    ? "0 24px 60px -34px rgb(var(--signal) / 0.5)"
                    : "none",
                } as React.CSSProperties}
              >
                <div className="flex h-full flex-col">
                  <div className="border-b border-line px-4 pb-3.5 pt-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[9px] text-muted">
                          Course / {String(index + 1).padStart(3, "0")}
                        </span>
                        {isActive ? (
                          <StatusStamp tone="signal" className="-rotate-1">
                            Active
                          </StatusStamp>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-lens border border-line px-1.5 py-0.5 font-sans text-[9px] font-medium text-muted">
                            <SignalDot tone="ink" className="opacity-35" />
                            Dormant
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId((current) => (current === p.id ? null : p.id))
                        }
                        aria-label={`Delete ${p.name}`}
                        aria-expanded={confirmDeleteId === p.id}
                        title="Delete course"
                        className={`grid h-6 w-6 place-items-center border transition-colors ${
                          confirmDeleteId === p.id
                            ? "border-ember bg-ember/10 text-ember"
                            : "border-transparent text-muted hover:border-ember/40 hover:text-ember"
                        }`}
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <h2 className="mt-3 break-words font-display text-[1.9rem] leading-[0.98] tracking-[-0.02em]">
                      {p.name}
                    </h2>
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-[10px] text-muted">
                      <span>Exam / {formatDateReadable(p.examDate)}</span>
                      <span className="text-line">/</span>
                      <span className={daysLeft <= 3 ? "font-semibold text-ember" : "text-ink"}>
                        {daysLeft} days left
                      </span>
                    </p>
                  </div>

                  {confirmDeleteId === p.id && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ember/30 bg-ember/[0.06] px-4 py-2.5">
                      <span className="font-sans text-[10px] font-semibold text-ember">
                        Delete this course?
                      </span>
                      <span className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePlan(p.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-plate border border-ember bg-ember px-2.5 py-1.5 font-sans text-[10px] font-semibold text-bone-fixed transition-colors hover:border-ink hover:bg-ink dark:text-ink-fixed"
                        >
                          Delete course
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-plate border border-line px-2.5 py-1.5 font-sans text-[10px] font-medium text-muted transition-colors hover:border-ink hover:text-ink"
                        >
                          Keep
                        </button>
                      </span>
                    </div>
                  )}

                  <div className="flex-1 space-y-4 px-4 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {p.subjects.map((s) => (
                        <span
                          key={s.id}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-lens border border-line bg-paper/40 px-2 py-1 text-[10px] text-muted"
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: s.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{s.name}</span>
                        </span>
                      ))}
                    </div>

                    <div>
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <Eyebrow>Readiness</Eyebrow>
                          <p className="mt-1.5 font-mono text-[28px] font-medium leading-none tabular-nums">
                            {String(readiness).padStart(2, "0")}
                            <span className="ml-0.5 text-sm font-normal text-muted">%</span>
                          </p>
                        </div>
                        <span className="font-sans text-[10px] text-muted">
                          {readiness >= 70
                            ? "On profile"
                            : readiness >= 35
                            ? "Building"
                            : "Opening phase"}
                        </span>
                      </div>
                      <ProgressBar
                        value={readiness}
                        tone={readiness >= 70 ? "signal" : readiness >= 35 ? "cobalt" : "ink"}
                        ticks
                        className="mt-2.5"
                        label={`${p.name} readiness`}
                      />
                    </div>

                    <div className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-plate border border-line">
                      <div className="px-2.5 py-2.5">
                        <p className="font-sans text-[9px] text-muted">Cleared</p>
                        <p className="mt-1 font-mono text-[11px] font-medium leading-none tabular-nums">
                          {completed}/{p.tasks.length}
                        </p>
                      </div>
                      <div className="px-2.5 py-2.5">
                        <p className="font-sans text-[9px] text-muted">Budget</p>
                        <p className="mt-1 font-mono text-[11px] font-medium leading-none tabular-nums">
                          {formatMinutesHuman(p.dailyStudyTime)}
                        </p>
                      </div>
                      <div className="px-2.5 py-2.5">
                        <p className="font-sans text-[9px] text-muted">Streak</p>
                        <p className="mt-1 font-mono text-[11px] font-medium leading-none tabular-nums">
                          {String(p.streak).padStart(2, "0")}d
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
                    <span className="font-sans text-[10px] text-muted">
                      {p.subjects.length} {p.subjects.length === 1 ? "subject" : "subjects"} / {p.tasks.length} {p.tasks.length === 1 ? "block" : "blocks"}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectPlan(p.id)}
                      className={`inline-flex items-center gap-1.5 rounded-plate border px-3 py-2 font-sans text-[10px] font-semibold transition-colors ${
                        isActive
                          ? "border-signal/60 bg-signal/10 text-signal-deep hover:bg-signal hover:text-ink-fixed"
                          : "border-transparent bg-signal text-ink-fixed hover:brightness-[1.06]"
                      }`}
                    >
                      {isActive ? "Open course" : "Activate"}
                      <ArrowUpRightIcon className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </SpotlightCard>
            );
          })}

          <button
            type="button"
            onClick={onNewPlan}
            className={`group flex min-h-[320px] flex-col justify-between rounded-plate border border-dashed border-line/90 bg-surface/40 p-5 text-left transition-colors hover:border-signal/70 hover:bg-signal/[0.04] ${ghostSpanClass}`}
          >
            <div className="flex w-full items-start justify-between gap-3">
              <span className="font-mono text-[9px] text-muted">
                Course / {String(plans.length + 1).padStart(3, "0")}
              </span>
              <span className="grid h-7 w-7 place-items-center rounded-full border border-line text-muted transition-colors group-hover:border-signal group-hover:bg-signal group-hover:text-ink-fixed">
                <PlusIcon className="h-4 w-4" />
              </span>
            </div>

            <div>
              <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                Unassigned
              </p>
              <p className="mt-2 max-w-[15rem] font-display text-[1.9rem] italic leading-[0.98] text-muted transition-colors group-hover:text-ink">
                Chart the next course.
              </p>
            </div>

            <div className="flex w-full items-center justify-between gap-3 border-t border-dashed border-line pt-3">
              <span className="font-sans text-[10px] text-muted">Blank chart</span>
              <span className="inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold text-ink">
                Start charting
                <ArrowUpRightIcon className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
