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
import { BookOpenIcon, CrossIcon, PlusIcon, SparklesIcon, TrashIcon } from "./Icons";
import { SubjectPdfControl } from "./SubjectPdfControl";

interface SetupViewProps {
  onCreatePlan: (plan: StudyPlan) => void;
  onLoadSamplePlan: () => void;
  onRequireAuth: (message: string) => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

const DIFFICULTIES: Array<{ value: Difficulty; label: string; mins: number }> = [
  { value: "easy", label: "Easy", mins: 25 },
  { value: "medium", label: "Medium", mins: 35 },
  { value: "hard", label: "Hard", mins: 45 },
];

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

    let workloadLabel = "Ready";
    let workloadTone = "text-[#71717A] dark:text-slate-400";
    if (previewTasks.length > 0) {
      if (loadRatio <= 0.65) {
        workloadLabel = "Light Pace";
        workloadTone = "text-[#059669] dark:text-[#34D399]";
      } else if (loadRatio <= 0.95) {
        workloadLabel = "Balanced";
        workloadTone = "text-[#059669] dark:text-[#34D399]";
      } else if (loadRatio <= 1.2) {
        workloadLabel = "Intense";
        workloadTone = "text-[#4F46E5] dark:text-[#818CF8]";
      } else {
        workloadLabel = "High Density";
        workloadTone = "text-[#E11D48] dark:text-rose-400";
      }
    }

    return {
      totalTopics,
      learnCount,
      revCount,
      avgDailyMinutes,
      workloadLabel,
      workloadTone,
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
    <div className="space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 border border-[#4F46E5]/20 dark:border-[#818CF8]/30 text-[11px] font-mono uppercase tracking-[0.14em] text-[#4F46E5] dark:text-[#818CF8] mb-3">
              <BookOpenIcon className="w-3.5 h-3.5" />
              <span>Academic Paper Studio · 1d / 3d / 7d Spaced Repetition</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B] dark:text-[#F8FAFC]">
              Design Your Adaptive Exam Schedule
            </h1>
            <p className="text-sm text-[#71717A] dark:text-slate-400 mt-2 leading-relaxed">
              Paste syllabus chapters or attach PDF syllabi. StudyPulse interleaves{" "}
              <span className="text-[#4F46E5] dark:text-[#818CF8] font-semibold">Learn</span> sessions with automatic{" "}
              <span className="text-[#059669] dark:text-[#34D399] font-semibold">1-3-7 day Revision</span> blocks fitted to your daily focus budget.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onLoadSamplePlan}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] dark:bg-[#818CF8] dark:hover:bg-[#6366F1] text-white dark:text-slate-950 font-semibold text-sm transition-colors shadow-sm"
            >
              <SparklesIcon className="w-4 h-4" />
              <span>Load Sample Exam Plan</span>
            </button>
            <span className="text-[11px] font-mono text-[#71717A] dark:text-slate-400 text-center lg:text-right">
              4 B.Tech CSE subjects · 18-day horizon
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={handleGenerate} className="space-y-6">
        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5 sm:p-6">
          <h2 className="text-base font-bold text-[#18181B] dark:text-[#F8FAFC] mb-4">
            1. Exam Parameters
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400 mb-2">
                Plan Name
              </label>
              <input
                type="text"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="e.g., End-Sem Exam Sprint"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-sm text-[#18181B] dark:text-[#F8FAFC] placeholder-[#71717A]/60 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400 mb-2">
                Exam Date
              </label>
              <input
                type="date"
                value={examDate}
                min={addDaysISO(today, 1)}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-sm font-mono tabular-nums text-[#18181B] dark:text-[#F8FAFC] focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400">
                  Daily Study Budget
                </label>
                <span className="font-mono tabular-nums text-sm font-bold text-[#4F46E5] dark:text-[#818CF8]">
                  {formatMinutesHuman(dailyStudyTime)}
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={480}
                step={15}
                value={dailyStudyTime}
                onChange={(e) => setDailyStudyTime(Number(e.target.value))}
                className="w-full accent-[#4F46E5] dark:accent-[#818CF8] cursor-pointer mt-2"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#71717A] dark:text-slate-400 mt-1">
                <span>30m</span>
                <span>4h</span>
                <span>8h</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#18181B] dark:text-[#F8FAFC]">
                2. Subjects, Smart Syllabus &amp; PDFs
              </h2>
              <p className="text-xs text-[#71717A] dark:text-slate-400">
                Set difficulty weight, paste chapters, or attach your official syllabus PDF.
              </p>
            </div>
            <button
              type="button"
              onClick={addSubject}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 text-xs font-semibold text-[#18181B] dark:text-[#F8FAFC] hover:border-[#4F46E5] dark:hover:border-[#818CF8] transition-colors shadow-sm"
            >
              <PlusIcon className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
              <span>Add Subject</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {subjects.map((subject, idx) => (
              <div
                key={subject.id}
                className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-1">
                    <span
                      className="w-2.5 h-8 rounded-full shrink-0"
                      style={{ backgroundColor: subject.color }}
                    />
                    <input
                      type="text"
                      value={subject.name}
                      onChange={(e) => updateSubject(subject.id, { name: e.target.value })}
                      placeholder={`Subject ${idx + 1} (e.g., Operating Systems)`}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-sm font-medium text-[#18181B] dark:text-[#F8FAFC] placeholder-[#71717A]/60 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8]"
                    />
                  </div>

                  {subjects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSubject(subject.id)}
                      aria-label="Remove subject"
                      className="p-2 rounded-lg bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-[#71717A] dark:text-slate-400 hover:text-[#E11D48] dark:hover:text-rose-400 transition-colors"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    {DIFFICULTIES.map((d) => {
                      const active = subject.difficulty === d.value;
                      const activeClass =
                        d.value === "hard"
                          ? "bg-[#E11D48]/10 text-[#E11D48] dark:text-rose-400 border-[#E11D48]/40 font-semibold"
                          : d.value === "medium"
                          ? "bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] border-[#4F46E5]/40 font-semibold"
                          : "bg-[#059669]/10 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] border-[#059669]/40 font-semibold";
                      return (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => updateSubject(subject.id, { difficulty: d.value })}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors border ${
                            active
                              ? activeClass
                              : "bg-[#FAF8F5] dark:bg-slate-900 text-[#71717A] dark:text-slate-400 border-[#E7E5E4] dark:border-slate-700 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
                          }`}
                        >
                          {d.label} {d.mins}m
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {SUBJECT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateSubject(subject.id, { color: c })}
                        aria-label={`Select color ${c}`}
                        className={`w-5 h-5 rounded-full transition-transform ${
                          subject.color === c
                            ? "scale-110 ring-2 ring-[#18181B] dark:ring-white ring-offset-2 ring-offset-white dark:ring-offset-[#1E293B]"
                            : "opacity-65 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  value={subject.syllabusNote || ""}
                  onChange={(e) => updateSubject(subject.id, { syllabusNote: e.target.value })}
                  placeholder="Optional focus note (e.g., Unit 1-4 PYQs priority)"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-xs text-[#18181B] dark:text-[#F8FAFC] placeholder-[#71717A]/60 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8]"
                />

                <SubjectPdfControl
                  subjectId={subject.id}
                  syllabusPdf={subject.syllabusPdf}
                  onChangePdf={(pdf: UploadedPDF | undefined) =>
                    updateSubject(subject.id, { syllabusPdf: pdf })
                  }
                  onRequireAuth={onRequireAuth}
                />

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-mono uppercase tracking-wider text-[#4F46E5] dark:text-[#818CF8] font-semibold">
                      Smart Syllabus Paste
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-[#71717A] dark:text-slate-400">
                      {subject.topics.length} topics
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <textarea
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
                      placeholder="Paste syllabus list (bullets, commas, or lines)..."
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-xs text-[#18181B] dark:text-[#F8FAFC] placeholder-[#71717A]/60 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8] resize-none"
                    />
                    <div className="flex items-center gap-2">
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
                        placeholder="Or add a topic & press Enter"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-xs text-[#18181B] dark:text-[#F8FAFC] placeholder-[#71717A]/60 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8]"
                      />
                      <button
                        type="button"
                        onClick={() => addSingleTopic(subject.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-xs font-medium text-[#18181B] dark:text-[#F8FAFC] hover:border-[#4F46E5] dark:hover:border-[#818CF8] transition-colors"
                      >
                        Add
                      </button>
                      {(pasteDrafts[subject.id] || "").trim().length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            applySmartPaste(subject.id, pasteDrafts[subject.id] || "")
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#059669]/10 dark:bg-[#34D399]/15 border border-[#059669]/35 text-xs font-semibold text-[#059669] dark:text-[#34D399] hover:bg-[#059669]/20 transition-colors"
                        >
                          Parse Paste
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {subject.topics.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1 max-h-36 overflow-y-auto">
                    {subject.topics.map((topic, tIdx) => (
                      <span
                        key={`${subject.id}-${tIdx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-xs text-[#18181B] dark:text-[#F8FAFC]"
                      >
                        <span className="truncate max-w-[200px]">{topic}</span>
                        <button
                          type="button"
                          onClick={() => removeTopic(subject.id, tIdx)}
                          aria-label={`Remove ${topic}`}
                          className="text-[#71717A] dark:text-slate-400 hover:text-[#E11D48] dark:hover:text-rose-400"
                        >
                          <CrossIcon className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 flex-1">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400">
                Total Topics
              </p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#18181B] dark:text-[#F8FAFC] mt-0.5">
                {summary.totalTopics}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400">
                Learn + Rev Blocks
              </p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#18181B] dark:text-[#F8FAFC] mt-0.5">
                <span className="text-[#4F46E5] dark:text-[#818CF8]">{summary.learnCount}</span>
                <span className="text-[#71717A] mx-1">+</span>
                <span className="text-[#059669] dark:text-[#34D399]">{summary.revCount}</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400">
                Avg Daily Load
              </p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#18181B] dark:text-[#F8FAFC] mt-0.5">
                {formatMinutesHuman(summary.avgDailyMinutes)}
                <span className="text-xs font-normal text-[#71717A] dark:text-slate-400">
                  {" "}
                  / {formatMinutesHuman(dailyStudyTime)}
                </span>
              </p>
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] dark:text-slate-400">
                Workload Status
              </p>
              <p className={`font-mono text-sm font-semibold mt-1.5 ${summary.workloadTone}`}>
                {summary.workloadLabel}
              </p>
            </div>
          </div>

          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] dark:bg-[#818CF8] dark:hover:bg-[#6366F1] text-white dark:text-slate-950 font-semibold text-sm transition-colors shrink-0 shadow-sm"
          >
            Generate Adaptive Schedule
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-[#E11D48]/10 border border-[#E11D48]/30 px-4 py-3 text-xs font-medium text-[#E11D48] dark:text-rose-400">
            {error}
          </div>
        )}
      </form>
    </div>
  );
};
