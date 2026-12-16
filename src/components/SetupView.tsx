import React, { useMemo, useState } from "react";
import {
  Difficulty,
  StudyPlan,
  Subject,
  UploadedPDF,
  addDaysISO,
  daysBetween,
  generateAdaptivePlan,
  parseSyllabusText,
  todayISO,
} from "../utils/scheduler";
import { SUBJECT_COLORS, formatMinutesHuman } from "../utils/storage";
import { CrossMark, Eyebrow, ProgressBar, SignalDot } from "./Editorial";
import {
  ArrowUpRightIcon,
  BookOpenIcon,
  CrossIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon,
} from "./Icons";
import ClickSpark from "./reactbits/ClickSpark";
import GlareHover from "./reactbits/GlareHover";
import SplitText from "./reactbits/SplitText";
import SpotlightCard from "./reactbits/SpotlightCard";
import { SubjectPdfControl } from "./SubjectPdfControl";

interface SetupViewProps {
  onCreatePlan: (plan: StudyPlan) => void;
  onLoadSamplePlan: () => void;
  onRequireAuth: (message: string) => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

const DIFFICULTIES: Array<{ value: Difficulty; label: string; short: string; mins: number }> = [
  { value: "easy", label: "Easy", short: "E", mins: 25 },
  { value: "medium", label: "Medium", short: "M", mins: 35 },
  { value: "hard", label: "Hard", short: "H", mins: 45 },
];

const difficultyActive: Record<Difficulty, string> = {
  easy: "border-teal bg-teal/10 text-teal",
  medium: "border-amber bg-amber/10 text-amber",
  hard: "border-ember bg-ember/10 text-ember",
};

const sampleCardVars = {
  "--spotlight-card-surface": "#070f18",
  "--spotlight-card-border": "rgba(240, 182, 75, 0.26)",
  "--spotlight-card-shadow": "0 40px 100px -60px rgba(0,0,0,0.9)",
} as React.CSSProperties;

const subjectCardVars = {
  "--spotlight-card-surface": "rgb(var(--surface))",
  "--spotlight-card-border": "rgb(var(--line))",
  "--spotlight-card-shadow": "none",
} as React.CSSProperties;

export const SetupView: React.FC<SetupViewProps> = ({
  onCreatePlan,
  onLoadSamplePlan,
  onRequireAuth,
}) => {
  const today = todayISO();
  const [planName, setPlanName] = useState("");
  const [examDate, setExamDate] = useState(addDaysISO(today, 18));
  const [dailyStudyTime, setDailyStudyTime] = useState(180);
  const [subjects, setSubjects] = useState<Subject[]>([
    {
      id: uid(),
      name: "",
      topics: [],
      difficulty: "medium",
      color: SUBJECT_COLORS[0],
      syllabusNote: "",
    },
  ]);
  const [pasteDrafts, setPasteDrafts] = useState<Record<string, string>>({});
  const [singleTopicDrafts, setSingleTopicDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const addSubject = () => {
    setSubjects((prev) => [
      ...prev,
      {
        id: uid(),
        name: "",
        topics: [],
        difficulty: "medium",
        color: SUBJECT_COLORS[prev.length % SUBJECT_COLORS.length],
        syllabusNote: "",
      },
    ]);
  };

  const updateSubject = (id: string, patch: Partial<Subject>) => {
    setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeSubject = (id: string) => {
    setSubjects((prev) => prev.filter((s) => s.id !== id));
  };

  const applySmartPaste = (subjectId: string, rawText: string) => {
    const parsed = parseSyllabusText(rawText);
    if (parsed.length === 0) return;
    setSubjects((prev) =>
      prev.map((s) => {
        if (s.id !== subjectId) return s;
        const merged = Array.from(new Set([...s.topics, ...parsed])).slice(0, 60);
        return { ...s, topics: merged };
      })
    );
    setPasteDrafts((prev) => ({ ...prev, [subjectId]: "" }));
  };

  const addSingleTopic = (subjectId: string) => {
    const val = (singleTopicDrafts[subjectId] || "").trim();
    if (val.length < 2) return;
    setSubjects((prev) =>
      prev.map((s) => {
        if (s.id !== subjectId) return s;
        if (s.topics.includes(val)) return s;
        return { ...s, topics: [...s.topics, val].slice(0, 60) };
      })
    );
    setSingleTopicDrafts((prev) => ({ ...prev, [subjectId]: "" }));
  };

  const removeTopic = (subjectId: string, topicIndex: number) => {
    setSubjects((prev) =>
      prev.map((s) =>
        s.id === subjectId
          ? { ...s, topics: s.topics.filter((_, idx) => idx !== topicIndex) }
          : s
      )
    );
  };

  const summary = useMemo(() => {
    const totalTopics = subjects.reduce((acc, s) => acc + s.topics.length, 0);
    const totalDays = Math.max(1, daysBetween(today, examDate));
    const validSubjects = subjects.filter((s) => s.topics.length > 0 || Boolean(s.syllabusPdf));
    const previewTasks =
      examDate > today && validSubjects.length > 0
        ? generateAdaptivePlan(validSubjects, examDate, dailyStudyTime)
        : [];
    const learnCount = previewTasks.filter((t) => t.type === "learn").length;
    const revCount = previewTasks.filter((t) => t.type === "revision").length;
    const totalMinutes = previewTasks.reduce((acc, t) => acc + t.duration, 0);
    const avgDailyMinutes = Math.round(totalMinutes / totalDays);
    const loadRatio = dailyStudyTime > 0 ? avgDailyMinutes / dailyStudyTime : 0;

    let workloadLabel = "Awaiting input";
    let workloadClass = "text-muted";
    let loadPercent = 0;
    if (previewTasks.length > 0) {
      loadPercent = Math.min(100, Math.round(loadRatio * 100));
      if (loadRatio <= 0.65) {
        workloadLabel = "Light pace";
        workloadClass = "text-teal";
      } else if (loadRatio <= 0.95) {
        workloadLabel = "Balanced";
        workloadClass = "text-signal-deep";
      } else if (loadRatio <= 1.2) {
        workloadLabel = "Intense";
        workloadClass = "text-amber";
      } else {
        workloadLabel = "High density";
        workloadClass = "text-ember";
      }
    }

    return {
      totalTopics,
      totalDays,
      learnCount,
      revCount,
      avgDailyMinutes,
      workloadLabel,
      workloadClass,
      loadPercent,
      loadRatio,
    };
  }, [subjects, examDate, dailyStudyTime, today]);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (subjects.length === 0) {
      setError("Add at least one subject to build your schedule.");
      return;
    }

    for (const s of subjects) {
      if (!s.name.trim()) {
        setError("Every subject card requires a name.");
        return;
      }
      if (s.topics.length === 0 && !s.syllabusPdf) {
        setError(`Add topics or attach a syllabus PDF for "${s.name}".`);
        return;
      }
    }

    if (!examDate || examDate <= today) {
      setError("Choose an exam date in the future.");
      return;
    }

    const cleanedSubjects = subjects.map((s) => ({
      ...s,
      name: s.name.trim(),
      syllabusNote: s.syllabusNote?.trim() || undefined,
    }));

    const tasks = generateAdaptivePlan(cleanedSubjects, examDate, dailyStudyTime);
    if (tasks.length === 0) {
      setError("Unable to generate tasks from the current configuration.");
      return;
    }

    const newPlan: StudyPlan = {
      id: `plan-${uid()}`,
      name: planName.trim() || `Exam Plan (${examDate})`,
      subjects: cleanedSubjects,
      tasks,
      examDate,
      dailyStudyTime,
      generatedAt: today,
      streak: 0,
      lastStudyDate: "",
    };

    onCreatePlan(newPlan);
  };

  return (
    <div className="space-y-10">
      <section className="relative border-b border-line pb-9 sm:pb-12">
        <div className="grid items-end gap-8 lg:grid-cols-[1.45fr_0.55fr]">
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(3rem,6.4vw,5.2rem)] leading-[0.84] tracking-[-0.04em]">
              <SplitText
                text="Chart your"
                tag="span"
                splitType="chars"
                effect="rise"
                delay={26}
                duration={1.05}
                trigger="load"
                textAlign="left"
                className="block !overflow-visible"
              />
              <span className="mt-1 block italic text-signal-deep">exam course.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted">
              Feed the scheduler your syllabus, difficulty weights and a daily focus budget. It
              returns a spaced-repetition course plan with{" "}
              <span className="font-medium text-ink">learn</span> blocks and automatic{" "}
              <span className="font-medium text-ink">1 / 3 / 7-day revisions</span>.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="chip">
                <SignalDot /> Adaptive load
              </span>
              <span className="chip">
                <SignalDot tone="cobalt" /> 1–3–7 protocol
              </span>
              <span className="chip">
                <SignalDot tone="ember" /> PDF syllabus
              </span>
              <button
                type="button"
                onClick={onLoadSamplePlan}
                className="inline-flex items-center gap-1.5 rounded-lens border border-signal/60 bg-signal/[0.08] px-2.5 py-1 font-sans text-[11px] font-semibold text-signal-deep transition-colors hover:bg-signal/20 lg:hidden"
              >
                <SparklesIcon className="h-3.5 w-3.5" />
                Load sample course
              </button>
            </div>
          </div>

          <SpotlightCard
            theme="dark"
            spotlightColor="#f0b64b"
            intensity={0.12}
            spotlightSize={360}
            className="hidden !rounded-plate !p-0 !shadow-none lg:block"
            style={sampleCardVars}
          >
            <div className="night-scope relative overflow-hidden bg-night p-5 text-bone-fixed">
              <div className="sky pointer-events-none absolute inset-0" aria-hidden="true" />
              <div className="starfield pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
              <div className="noise-overlay pointer-events-none absolute inset-0" />
              <div className="relative">
                <div className="flex items-start justify-between gap-3 border-b border-bone-fixed/10 pb-3">
                  <div>
                    <p className="font-sans text-[9px] font-semibold uppercase tracking-[0.2em] text-signal">
                      Sample course
                    </p>
                    <p className="mt-1 font-sans text-[10px] text-bone-fixed/60">
                      04 subjects / 18-day sprint
                    </p>
                  </div>
                  <SparklesIcon className="h-4 w-4 text-signal" />
                </div>
                <p className="mt-4 font-display text-[28px] leading-[0.96] tracking-[-0.02em]">
                  B.Tech CSE
                  <br />
                  <span className="italic text-signal">exam plan.</span>
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2 border-y border-bone-fixed/10 py-3">
                  <div>
                    <p className="font-sans text-[9px] text-bone-fixed/55">Subjects</p>
                    <p className="mt-1 font-mono text-lg leading-none text-bone-fixed">04</p>
                  </div>
                  <div>
                    <p className="font-sans text-[9px] text-bone-fixed/55">Blocks</p>
                    <p className="mt-1 font-mono text-lg leading-none text-bone-fixed">93</p>
                  </div>
                  <div>
                    <p className="font-sans text-[9px] text-bone-fixed/55">Budget</p>
                    <p className="mt-1 font-mono text-lg leading-none text-bone-fixed">3h</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLoadSamplePlan}
                  className="mt-4 flex w-full items-center justify-between gap-3 rounded-plate border border-signal bg-signal px-3 py-2.5 font-sans text-[11px] font-semibold text-ink-fixed transition-colors hover:brightness-[1.06]"
                >
                  Load sample course
                  <ArrowUpRightIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </SpotlightCard>
        </div>
      </section>

      <form onSubmit={handleGenerate} className="space-y-10">
        <section className="panel overflow-hidden">
          <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <Eyebrow className="flex items-center gap-2">
                <CrossMark />
                Parameters / 01
              </Eyebrow>
              <h2 className="mt-1.5 font-display text-[1.55rem] leading-none tracking-[-0.02em]">
                Exam parameters.
              </h2>
            </div>
            <span className="font-sans text-[10px] text-muted">Boundary conditions</span>
          </header>

          <div className="grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="p-4 sm:p-5">
              <label htmlFor="plan-name" className="field-label">
                Plan name / file title
              </label>
              <input
                id="plan-name"
                type="text"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="End-Sem Exam Sprint"
                className="field"
              />
              <p className="mt-2 font-sans text-[10px] text-muted">
                Auto-named if left blank
              </p>
            </div>

            <div className="p-4 sm:p-5">
              <label htmlFor="exam-date" className="field-label">
                Exam date / deadline
              </label>
              <input
                id="exam-date"
                type="date"
                value={examDate}
                min={addDaysISO(today, 1)}
                onChange={(e) => setExamDate(e.target.value)}
                className="field font-mono tabular-nums"
              />
              <p className="mt-2 font-sans text-[10px] text-muted">
                {summary.totalDays} calendar days remaining
              </p>
            </div>

            <div className="p-4 sm:p-5">
              <div className="mb-2 flex items-end justify-between gap-3">
                <label htmlFor="study-budget" className="field-label !mb-0">
                  Daily focus budget
                </label>
                <span className="font-mono text-lg font-semibold leading-none text-ink tabular-nums">
                  {formatMinutesHuman(dailyStudyTime)}
                </span>
              </div>
              <input
                id="study-budget"
                type="range"
                min={30}
                max={480}
                step={15}
                value={dailyStudyTime}
                onChange={(e) => setDailyStudyTime(Number(e.target.value))}
                className="almanac-range mt-2"
              />
              <div className="mt-1 flex justify-between font-sans text-[10px] text-muted">
                <span>30m</span>
                <span>4h</span>
                <span>8h</span>
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow className="flex items-center gap-2">
                <CrossMark />
                Curriculum / 02
              </Eyebrow>
              <h2 className="mt-2 font-display text-[2.1rem] leading-none tracking-[-0.03em] sm:text-[2.5rem]">
                Subjects &amp; syllabus.
              </h2>
              <p className="mt-2.5 max-w-xl text-[13px] leading-relaxed text-muted">
                Name each subject, set its weight, then paste chapters or attach the official PDF.
              </p>
            </div>
            <button type="button" onClick={addSubject} className="btn btn-outline">
              <PlusIcon className="h-4 w-4" />
              Add subject
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {subjects.map((subject, idx) => (
              <SpotlightCard
                key={subject.id}
                theme="light"
                spotlightColor="#f0b64b"
                intensity={0.09}
                spotlightSize={340}
                className="!rounded-plate !p-0 !shadow-none"
                style={subjectCardVars}
              >
                <div className="flex h-full flex-col">
                  <div className="flex items-center justify-between gap-3 border-b border-line bg-paper/45 px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="font-sans text-[10px] font-semibold tracking-[0.02em] text-muted">
                        Subject {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: subject.color }}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5">
                        {SUBJECT_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => updateSubject(subject.id, { color: c })}
                            aria-label={`Select subject color ${c}`}
                            aria-pressed={subject.color === c}
                            className="grid h-6 w-6 place-items-center rounded-full"
                          >
                            <span
                              className={`h-3.5 w-3.5 rounded-full border transition-transform hover:scale-110 ${
                                subject.color === c
                                  ? "border-ink/70 ring-2 ring-ink/25 ring-offset-1 ring-offset-surface"
                                  : "border-transparent opacity-70"
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          </button>
                        ))}
                      </div>
                      {subjects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSubject(subject.id)}
                          aria-label={`Remove subject ${idx + 1}`}
                          className="ml-1 grid h-6 w-6 place-items-center rounded-plate border border-transparent text-muted transition-colors hover:border-ember/40 hover:text-ember"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 space-y-4 p-4 sm:p-5">
                    <div>
                      <label htmlFor={`subject-name-${subject.id}`} className="field-label">
                        Subject title
                      </label>
                      <input
                        id={`subject-name-${subject.id}`}
                        type="text"
                        value={subject.name}
                        onChange={(e) => updateSubject(subject.id, { name: e.target.value })}
                        placeholder={`e.g. Subject ${idx + 1} — Operating Systems`}
                        className="w-full border-0 border-b border-line bg-transparent px-0 py-2 font-display text-[22px] font-medium tracking-[-0.01em] text-ink placeholder:font-normal placeholder:text-muted focus:border-signal-deep focus-visible:ring-2 focus-visible:ring-signal/40"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="field-label !mb-1.5">Difficulty weight</p>
                        <div className="inline-flex rounded-lens border border-line bg-paper/40 p-0.5">
                          {DIFFICULTIES.map((d) => {
                            const active = subject.difficulty === d.value;
                            return (
                              <button
                                key={d.value}
                                type="button"
                                onClick={() => updateSubject(subject.id, { difficulty: d.value })}
                                className={`rounded-lens border border-transparent px-2.5 py-1.5 font-sans text-[10px] font-semibold transition-colors ${
                                  active
                                    ? `${difficultyActive[d.value]} !border-transparent`
                                    : "text-muted hover:text-ink"
                                }`}
                                aria-pressed={active}
                              >
                                {d.short} / {d.mins}m
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <span className="font-sans text-[10px] text-muted">
                        {subject.topics.length} {subject.topics.length === 1 ? "topic" : "topics"}
                      </span>
                    </div>

                    <input
                      type="text"
                      value={subject.syllabusNote || ""}
                      onChange={(e) => updateSubject(subject.id, { syllabusNote: e.target.value })}
                      aria-label="Optional focus note"
                      placeholder="Optional focus note — e.g. Unit 1–4 PYQs priority"
                      className="field !py-2 !text-xs"
                    />

                    <SubjectPdfControl
                      subjectId={subject.id}
                      syllabusPdf={subject.syllabusPdf}
                      onChangePdf={(pdf: UploadedPDF | undefined) =>
                        updateSubject(subject.id, { syllabusPdf: pdf })
                      }
                      onRequireAuth={onRequireAuth}
                    />

                    <div className="space-y-2 border-t border-dashed border-line pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor={`paste-${subject.id}`}
                          className="font-sans text-[11px] font-semibold text-signal-deep"
                        >
                          Smart syllabus paste
                        </label>
                        <span className="font-sans text-[10px] text-muted">
                          Auto-parses lines, commas, bullets
                        </span>
                      </div>
                      <textarea
                        id={`paste-${subject.id}`}
                        rows={2}
                        value={pasteDrafts[subject.id] || ""}
                        onChange={(e) =>
                          setPasteDrafts((prev) => ({ ...prev, [subject.id]: e.target.value }))
                        }
                        onPaste={(e) => {
                          const pasted = e.clipboardData.getData("text");
                          if (
                            pasted &&
                            (pasted.includes("\n") || pasted.includes(",") || pasted.includes(";"))
                          ) {
                            e.preventDefault();
                            applySmartPaste(subject.id, pasted);
                          }
                        }}
                        placeholder="Paste chapters here — one per line, or comma separated..."
                        className="field resize-none !py-2 !text-xs"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={singleTopicDrafts[subject.id] || ""}
                          onChange={(e) =>
                            setSingleTopicDrafts((prev) => ({
                              ...prev,
                              [subject.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addSingleTopic(subject.id);
                            }
                          }}
                          aria-label="Add a topic"
                          placeholder="Or add one topic & press Enter"
                          className="field min-w-0 flex-1 !py-1.5 !text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => addSingleTopic(subject.id)}
                          className="btn btn-outline !px-3 !py-2"
                        >
                          Add
                        </button>
                        {(pasteDrafts[subject.id] || "").trim().length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              applySmartPaste(subject.id, pasteDrafts[subject.id] || "")
                            }
                            className="btn !border-signal-deep/50 !bg-signal/20 !px-3 !py-2 !text-signal-deep"
                          >
                            Parse
                          </button>
                        )}
                      </div>
                    </div>

                    {subject.topics.length > 0 && (
                      <div className="max-h-32 overflow-y-auto pr-1">
                        <div className="flex flex-wrap gap-1.5">
                          {subject.topics.map((topic, tIdx) => (
                            <span
                              key={`${subject.id}-${tIdx}`}
                              className="inline-flex max-w-full items-center gap-1.5 rounded-lens border border-line bg-paper/55 px-2.5 py-1 text-[11px] text-ink"
                            >
                              <span className="font-mono text-[9px] text-muted">
                                {String(tIdx + 1).padStart(2, "0")}
                              </span>
                              <span className="truncate">{topic}</span>
                              <button
                                type="button"
                                onClick={() => removeTopic(subject.id, tIdx)}
                                aria-label={`Remove ${topic}`}
                                className="shrink-0 text-muted transition-colors hover:text-ember"
                              >
                                <CrossIcon className="h-2.5 w-2.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </section>

        <section className="panel overflow-hidden">
          <div className="grid lg:grid-cols-[1fr_auto]">
            <div className="grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">
              <div className="p-4 sm:p-5">
                <Eyebrow>Total topics</Eyebrow>
                <p className="mt-2 font-mono text-2xl font-medium leading-none tabular-nums">
                  {String(summary.totalTopics).padStart(2, "0")}
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <Eyebrow>Learn + revision</Eyebrow>
                <p className="mt-2 font-mono text-2xl font-medium leading-none tabular-nums">
                  <span className="text-cobalt">{String(summary.learnCount).padStart(2, "0")}</span>
                  <span className="mx-1 text-muted">+</span>
                  <span className="text-teal">{String(summary.revCount).padStart(2, "0")}</span>
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <Eyebrow>Avg. daily load</Eyebrow>
                <p className="mt-2 font-mono text-2xl font-medium leading-none tabular-nums">
                  {formatMinutesHuman(summary.avgDailyMinutes)}
                  <span className="ml-1 text-[10px] font-normal text-muted">
                    / {formatMinutesHuman(dailyStudyTime)}
                  </span>
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <Eyebrow>Workload read</Eyebrow>
                <p
                  className={`mt-2 font-sans text-[13px] font-semibold ${summary.workloadClass}`}
                >
                  {summary.workloadLabel}
                </p>
                <ProgressBar
                  className="mt-2.5"
                  value={summary.loadPercent}
                  tone={
                    summary.loadRatio > 1.2
                      ? "ember"
                      : summary.loadRatio > 0.95
                      ? "amber"
                      : "signal"
                  }
                  label="Projected load against daily budget"
                />
              </div>
            </div>

            <div className="flex flex-col justify-center gap-2 border-t border-line p-4 sm:p-5 lg:border-l lg:border-t-0">
              <GlareHover
                width="100%"
                background="transparent"
                borderColor="transparent"
                borderRadius="3px"
                glareColor="#fff4d6"
                glareOpacity={0.5}
                glareSize={55}
                variant="sheen"
                mode="hover"
                className="!border-0 !bg-transparent"
              >
                <ClickSpark
                  sparkColor={["#f0b64b", "#63d3ba", "#85a7ff"]}
                  sparkSize={8}
                  sparkRadius={22}
                  sparkCount={6}
                  duration={0.55}
                  glow={0.45}
                  shape="line"
                  className="w-full"
                >
                  <button type="submit" className="btn btn-primary w-full !px-6 !py-4">
                    Generate adaptive schedule
                    <ArrowUpRightIcon className="h-4 w-4" />
                  </button>
                </ClickSpark>
              </GlareHover>
              <p className="text-center font-sans text-[9px] leading-relaxed text-muted lg:text-right">
                Deterministic scheduler — nothing leaves this device in guest mode
              </p>
            </div>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-plate border border-ember/40 bg-ember/[0.08] px-4 py-3 text-[13px] font-medium text-ember"
          >
            <BookOpenIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </div>
  );
};
