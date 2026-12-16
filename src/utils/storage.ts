import {
  StudyPlan,
  Subject,
  addDaysISO,
  generateAdaptivePlan,
  todayISO,
} from "./scheduler";
import { type StudyPlanDB, type StudyPlanData } from "../lib/supabase";

const STORAGE_KEY = "studypulse_warroom_plans_v1";
const THEME_KEY = "studypulse_paper_theme_v1";

export interface LocalPlansState {
  plans: StudyPlan[];
  activePlanId: string | null;
}

export const SUBJECT_COLORS = [
  "#2b4fcb",
  "#057a6b",
  "#b21850",
  "#966600",
  "#5a43c2",
  "#c92f16",
  "#586b00",
  "#1c6e8c",
];

export const loadThemePreference = (): "light" | "dark" => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

export const saveThemePreference = (theme: "light" | "dark"): void => {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    return;
  }
};

export const loadLocalState = (): LocalPlansState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { plans: [], activePlanId: null };
    const parsed = JSON.parse(raw) as Partial<LocalPlansState>;
    const plans = Array.isArray(parsed.plans) ? parsed.plans : [];
    const activePlanId =
      typeof parsed.activePlanId === "string" && plans.some((p) => p.id === parsed.activePlanId)
        ? parsed.activePlanId
        : plans[0]?.id ?? null;
    return { plans, activePlanId };
  } catch {
    return { plans: [], activePlanId: null };
  }
};

export const saveLocalState = (state: LocalPlansState): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    return;
  }
};

export const dbPlanToStudyPlan = (row: StudyPlanDB): StudyPlan => ({
  id: row.id,
  name: row.name,
  subjects: (row.plan_data.subjects || []).map((s) => ({
    id: s.id,
    name: s.name,
    topics: s.topics || [],
    difficulty: s.difficulty,
    color: s.color,
    syllabusNote: s.syllabusNote,
    syllabusPdf: s.syllabusPdf,
  })),
  tasks: (row.plan_data.tasks || []).map((t) => ({
    id: t.id,
    subjectId: t.subjectId,
    topic: t.topic,
    duration: t.duration,
    type: t.type,
    reviewStage: t.reviewStage,
    completed: t.completed,
    skipped: t.skipped,
    date: t.date,
  })),
  examDate: row.exam_date || addDaysISO(todayISO(), 14),
  dailyStudyTime: row.plan_data.dailyStudyTime || 120,
  generatedAt: row.plan_data.generatedAt || todayISO(),
  streak: row.plan_data.streak || 0,
  lastStudyDate: row.plan_data.lastStudyDate || "",
});

export const studyPlanToDbData = (plan: StudyPlan): StudyPlanData => ({
  subjects: plan.subjects,
  tasks: plan.tasks,
  dailyStudyTime: plan.dailyStudyTime,
  generatedAt: plan.generatedAt,
  streak: plan.streak,
  lastStudyDate: plan.lastStudyDate,
  totalCompleted: plan.tasks.filter((t) => t.completed).length,
});

export const createSampleExamPlan = (): StudyPlan => {
  const examDate = addDaysISO(todayISO(), 18);
  const dailyStudyTime = 180;
  const subjects: Subject[] = [
    {
      id: "os-cse",
      name: "Operating Systems",
      difficulty: "hard",
      color: "#2b4fcb",
      syllabusNote: "Core kernel, scheduling & memory internals",
      topics: [
        "Process States & CPU Scheduling",
        "Mutex, Semaphores & Classic Sync",
        "Deadlocks & Banker's Algorithm",
        "Virtual Memory, Paging & TLB",
        "Page Replacement & Thrashing",
        "File Systems & Disk Scheduling",
      ],
    },
    {
      id: "dbms-cse",
      name: "DBMS",
      difficulty: "medium",
      color: "#057a6b",
      syllabusNote: "Relational design, SQL & transaction safety",
      topics: [
        "ER Modeling & Relational Algebra",
        "Functional Dependencies & BCNF",
        "SQL Joins, Subqueries & Views",
        "B+ Trees & Hash Indexing",
        "ACID Properties & Serializability",
        "2PL Concurrency & WAL Recovery",
      ],
    },
    {
      id: "cn-cse",
      name: "Computer Networks",
      difficulty: "medium",
      color: "#966600",
      syllabusNote: "Protocol stack from MAC to Transport & App",
      topics: [
        "OSI & TCP/IP Reference Layers",
        "CRC, Sliding Window & MAC",
        "IPv4 Subnetting & CIDR Routing",
        "OSPF, BGP & Link-State Routing",
        "TCP Flow & Congestion Control",
        "DNS, HTTP/2 & TLS Handshake",
      ],
    },
    {
      id: "algo-cse",
      name: "Algorithms",
      difficulty: "hard",
      color: "#b21850",
      syllabusNote: "Complexity proofs, DP & graph optimization",
      topics: [
        "Asymptotic Bounds & Master Theorem",
        "Divide & Conquer, Quick & Merge Sort",
        "Greedy Choice, Huffman & MST",
        "Dynamic Programming: Knapsack & LCS",
        "BFS, DFS, Topological Sort & SCC",
        "Dijkstra, Bellman-Ford & NP-Completeness",
      ],
    },
  ];

  const tasks = generateAdaptivePlan(subjects, examDate, dailyStudyTime);

  return {
    id: `plan-${Math.random().toString(36).slice(2, 10)}`,
    name: "B.Tech CSE Exam Plan",
    subjects,
    tasks,
    examDate,
    dailyStudyTime,
    generatedAt: todayISO(),
    streak: 0,
    lastStudyDate: "",
  };
};

export const formatMinutesHuman = (mins: number): string => {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
};

export const formatDateReadable = (iso: string): string => {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
};

export const formatWeekdayShort = (iso: string): string => {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("en-US", { weekday: "short" });
};
