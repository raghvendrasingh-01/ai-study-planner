export type Difficulty = "easy" | "medium" | "hard";

export interface UploadedPDF {
  name: string;
  url: string;
  path: string;
  uploadedAt: string;
}

export interface Subject {
  id: string;
  name: string;
  topics: string[];
  difficulty: Difficulty;
  color: string;
  syllabusNote?: string;
  syllabusPdf?: UploadedPDF;
}

export interface StudyTask {
  id: string;
  subjectId: string;
  topic: string;
  duration: number;
  type: "learn" | "revision";
  reviewStage?: number;
  completed: boolean;
  skipped: boolean;
  date: string;
}

export interface StudyPlan {
  id: string;
  name: string;
  subjects: Subject[];
  tasks: StudyTask[];
  examDate: string;
  dailyStudyTime: number;
  generatedAt: string;
  streak: number;
  lastStudyDate: string;
}

const DIFF_MINUTES: Record<Difficulty, number> = { easy: 25, medium: 35, hard: 45 };
const DIFF_WEIGHT: Record<Difficulty, number> = { easy: 0.75, medium: 1, hard: 1.5 };
const REVIEW_OFFSETS = [1, 3, 7];

const toISODate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

const parseISODate = (iso: string): Date => {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
};

export const todayISO = (): string => toISODate(new Date());

export const addDaysISO = (iso: string, days: number): string => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export const daysBetween = (startISO: string, endISO: string): number => {
  const s = parseISODate(startISO);
  const e = parseISODate(endISO);
  const utcS = Date.UTC(s.getFullYear(), s.getMonth(), s.getDate());
  const utcE = Date.UTC(e.getFullYear(), e.getMonth(), e.getDate());
  return Math.max(0, Math.ceil((utcE - utcS) / 86400000));
};

const uid = (): string => Math.random().toString(36).slice(2, 10);

export const parseSyllabusText = (raw: string): string[] =>
  raw
    .split(/\r?\n|,|;/)
    .map((line) => line.replace(/^[\s\-•*\d.)]+/, "").trim())
    .filter((line) => line.length >= 2)
    .slice(0, 60);

export const generateAdaptivePlan = (
  subjects: Subject[],
  examDate: string,
  dailyStudyTime: number
): StudyTask[] => {
  const start = todayISO();
  const totalDays = daysBetween(start, examDate);
  if (totalDays <= 0 || subjects.length === 0) return [];

  const normalizedSubjects = subjects
    .map((s) => ({
      ...s,
      topics:
        s.topics.length > 0
          ? s.topics
          : s.syllabusPdf
          ? [`Study ${s.name} (PDF Syllabus)`]
          : [],
    }))
    .filter((s) => s.topics.length > 0);

  if (normalizedSubjects.length === 0) return [];

  const learnHorizon = Math.max(1, Math.floor(totalDays * 0.72));
  const dayLoad = new Map<string, number>();
  const tasks: StudyTask[] = [];

  const sortedSubjects = [...normalizedSubjects].sort(
    (a, b) => DIFF_WEIGHT[b.difficulty] - DIFF_WEIGHT[a.difficulty]
  );

  const queue: Array<{ subject: Subject; topic: string }> = [];
  const maxTopics = Math.max(...sortedSubjects.map((s) => s.topics.length), 0);
  for (let i = 0; i < maxTopics; i++) {
    for (const subject of sortedSubjects) {
      if (subject.topics[i]) {
        queue.push({ subject, topic: subject.topics[i] });
      }
    }
  }

  const pickDay = (minOffset: number, maxOffset: number, duration: number): string => {
    let bestDay = addDaysISO(start, Math.min(minOffset, totalDays - 1));
    let bestLoad = Infinity;
    const upper = Math.min(maxOffset, totalDays - 1);
    for (let d = Math.max(0, minOffset); d <= upper; d++) {
      const iso = addDaysISO(start, d);
      const load = dayLoad.get(iso) ?? 0;
      if (load + duration <= dailyStudyTime && load < bestLoad) return iso;
      if (load < bestLoad) {
        bestLoad = load;
        bestDay = iso;
      }
    }
    return bestDay;
  };

  queue.forEach(({ subject, topic }, idx) => {
    const baseDur = DIFF_MINUTES[subject.difficulty];
    const targetOffset = Math.min(
      learnHorizon - 1,
      Math.floor((idx / Math.max(1, queue.length)) * learnHorizon)
    );
    const learnDate = pickDay(targetOffset, learnHorizon - 1, baseDur);
    dayLoad.set(learnDate, (dayLoad.get(learnDate) ?? 0) + baseDur);

    tasks.push({
      id: uid(),
      subjectId: subject.id,
      topic,
      duration: baseDur,
      type: "learn",
      completed: false,
      skipped: false,
      date: learnDate,
    });

    const learnOffset = daysBetween(start, learnDate);
    const revDur = Math.max(15, Math.round(baseDur * 0.6));
    REVIEW_OFFSETS.forEach((gap, stageIdx) => {
      const revOffset = learnOffset + gap;
      if (revOffset < totalDays) {
        const revDate = pickDay(revOffset, Math.min(totalDays - 1, revOffset + 2), revDur);
        dayLoad.set(revDate, (dayLoad.get(revDate) ?? 0) + revDur);
        tasks.push({
          id: uid(),
          subjectId: subject.id,
          topic,
          duration: revDur,
          type: "revision",
          reviewStage: stageIdx + 1,
          completed: false,
          skipped: false,
          date: revDate,
        });
      }
    });
  });

  return tasks.sort((a, b) => a.date.localeCompare(b.date));
};

export const rebalanceMissedTasks = (plan: StudyPlan): StudyTask[] => {
  const today = todayISO();
  const remainingDays = Math.max(1, daysBetween(today, plan.examDate));
  const dayLoad = new Map<string, number>();

  plan.tasks.forEach((t) => {
    if (!t.completed && !t.skipped && t.date >= today) {
      dayLoad.set(t.date, (dayLoad.get(t.date) ?? 0) + t.duration);
    }
  });

  return plan.tasks
    .map((t) => {
      const isOverdue = !t.completed && (t.date < today || t.skipped);
      if (!isOverdue) return t;
      let chosen = today;
      let minLoad = Infinity;
      for (let d = 0; d < remainingDays; d++) {
        const iso = addDaysISO(today, d);
        const load = dayLoad.get(iso) ?? 0;
        if (load < minLoad) {
          minLoad = load;
          chosen = iso;
        }
      }
      dayLoad.set(chosen, (dayLoad.get(chosen) ?? 0) + t.duration);
      return { ...t, date: chosen, skipped: false };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
};

export const computeReadiness = (plan: StudyPlan): number => {
  if (plan.tasks.length === 0) return 0;
  const weightMap = new Map(plan.subjects.map((s) => [s.id, DIFF_WEIGHT[s.difficulty]]));
  let total = 0;
  let done = 0;
  plan.tasks.forEach((t) => {
    const w = (weightMap.get(t.subjectId) ?? 1) * (t.type === "learn" ? 1.2 : 0.8);
    total += w;
    if (t.completed) done += w;
  });
  return total > 0 ? Math.round((done / total) * 100) : 0;
};
