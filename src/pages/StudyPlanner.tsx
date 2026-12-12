import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AuthModal } from "../components/AuthModal";
import { DashboardView } from "../components/DashboardView";
import {
  ArrowLeftIcon,
  CloudIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
} from "../components/Icons";
import { SavedPlansView } from "../components/SavedPlansView";
import { SetupView } from "../components/SetupView";
import { useAuth } from "../context/AuthContext";
import {
  createStudyPlan,
  deleteStudyPlan as deleteRemotePlan,
  getUserStudyPlans,
  setActivePlan as setRemoteActivePlan,
  updateStudyPlan,
} from "../lib/supabase";
import { StudyPlan, addDaysISO, todayISO } from "../utils/scheduler";
import {
  createSampleExamPlan,
  dbPlanToStudyPlan,
  loadLocalState,
  loadThemePreference,
  saveLocalState,
  saveThemePreference,
  studyPlanToDbData,
} from "../utils/storage";

type AppView = "dashboard" | "setup" | "plans";
type SyncStatus = "synced" | "syncing" | "offline" | "error";

const StudyPlanner: React.FC = () => {
  const { user, signOut } = useAuth();
  const [searchParams] = useSearchParams();
  const initialLocal = useMemo(() => loadLocalState(), []);

  const [theme, setTheme] = useState<"light" | "dark">(() => loadThemePreference());
  const [plans, setPlans] = useState<StudyPlan[]>(initialLocal.plans);
  const [activePlanId, setActivePlanId] = useState<string | null>(initialLocal.activePlanId);
  const [view, setView] = useState<AppView>(() => {
    if (searchParams.get("new") === "true") return "setup";
    const urlPlan = searchParams.get("plan");
    if (urlPlan && initialLocal.plans.some((p) => p.id === urlPlan)) return "dashboard";
    return initialLocal.plans.length > 0 ? "dashboard" : "setup";
  });

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(user ? "syncing" : "offline");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);
  const [guestBannerDismissed, setGuestBannerDismissed] = useState(false);

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const plansRef = useRef<StudyPlan[]>(plans);
  plansRef.current = plans;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    if (!user) {
      saveLocalState({ plans, activePlanId });
    }
  }, [plans, activePlanId, user]);

  useEffect(() => {
    if (!user) {
      setSyncStatus("offline");
      return;
    }

    let mounted = true;
    const loadCloud = async () => {
      setSyncStatus("syncing");
      try {
        const remoteRows = await getUserStudyPlans();
        if (!mounted) return;

        if (remoteRows.length > 0) {
          const mapped = remoteRows.map(dbPlanToStudyPlan);
          setPlans(mapped);

          const urlPlan = searchParams.get("plan");
          const isNew = searchParams.get("new") === "true";
          const activeRow = remoteRows.find((r) => r.is_active) || remoteRows[0];

          if (isNew) {
            setActivePlanId(activeRow.id);
            setView("setup");
          } else if (urlPlan && mapped.some((p) => p.id === urlPlan)) {
            setActivePlanId(urlPlan);
            setView("dashboard");
          } else {
            setActivePlanId(activeRow.id);
            setView("dashboard");
          }
          setSyncStatus("synced");
          return;
        }

        const localSeed = plansRef.current;
        if (localSeed.length > 0) {
          const uploaded: StudyPlan[] = [];
          for (const localPlan of localSeed) {
            const created = await createStudyPlan({
              name: localPlan.name,
              plan_data: studyPlanToDbData(localPlan),
              exam_date: localPlan.examDate,
            });
            if (created) {
              uploaded.push(dbPlanToStudyPlan(created));
            }
          }
          if (!mounted) return;
          if (uploaded.length > 0) {
            await setRemoteActivePlan(uploaded[0].id);
            setPlans(uploaded);
            setActivePlanId(uploaded[0].id);
            setView("dashboard");
          }
        }
        setSyncStatus("synced");
      } catch {
        if (mounted) setSyncStatus("error");
      }
    };

    loadCloud();

    return () => {
      mounted = false;
    };
  }, [user, searchParams]);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const urlPlan = searchParams.get("plan");
    if (urlPlan && plans.some((p) => p.id === urlPlan)) {
      setActivePlanId(urlPlan);
      setView("dashboard");
    } else if (searchParams.get("new") === "true") {
      setView("setup");
    }
  }, [searchParams, plans]);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === activePlanId) || plans[0] || null,
    [plans, activePlanId]
  );

  useEffect(() => {
    if (!activePlan) return;
    const today = todayISO();
    const yesterday = addDaysISO(today, -1);
    if (
      activePlan.streak > 0 &&
      activePlan.lastStudyDate &&
      activePlan.lastStudyDate !== today &&
      activePlan.lastStudyDate !== yesterday
    ) {
      setPlans((prev) =>
        prev.map((p) => (p.id === activePlan.id ? { ...p, streak: 0 } : p))
      );
    }
  }, [activePlan]);

  const openAuthModal = useCallback((reason?: string) => {
    setAuthReason(reason);
    setAuthModalOpen(true);
  }, []);

  const persistPlanUpdate = useCallback(
    (updated: StudyPlan) => {
      if (!user) return;
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      setSyncStatus("syncing");
      saveTimeoutRef.current = setTimeout(async () => {
        const res = await updateStudyPlan(updated.id, {
          name: updated.name,
          exam_date: updated.examDate,
          plan_data: studyPlanToDbData(updated),
        });
        setSyncStatus(res ? "synced" : "error");
      }, 600);
    },
    [user]
  );

  const handleCreatePlan = useCallback(
    async (newPlan: StudyPlan) => {
      if (user) {
        setSyncStatus("syncing");
        const created = await createStudyPlan({
          name: newPlan.name,
          plan_data: studyPlanToDbData(newPlan),
          exam_date: newPlan.examDate,
        });
        if (created) {
          await setRemoteActivePlan(created.id);
          const syncedPlan = dbPlanToStudyPlan(created);
          setPlans((prev) => [syncedPlan, ...prev]);
          setActivePlanId(syncedPlan.id);
          setSyncStatus("synced");
          setView("dashboard");
          return;
        }
        setSyncStatus("error");
      }

      setPlans((prev) => [newPlan, ...prev]);
      setActivePlanId(newPlan.id);
      setView("dashboard");
    },
    [user]
  );

  const handleLoadSamplePlan = useCallback(async () => {
    const sample = createSampleExamPlan();
    await handleCreatePlan(sample);
  }, [handleCreatePlan]);

  const handleUpdateActivePlan = useCallback(
    (updater: (current: StudyPlan) => StudyPlan) => {
      if (!activePlan) return;
      let nextPlanSnapshot: StudyPlan | null = null;
      setPlans((prev) =>
        prev.map((p) => {
          if (p.id !== activePlan.id) return p;
          const next = updater(p);
          nextPlanSnapshot = next;
          return next;
        })
      );
      if (nextPlanSnapshot) {
        persistPlanUpdate(nextPlanSnapshot);
      }
    },
    [activePlan, persistPlanUpdate]
  );

  const handleSelectPlan = useCallback(
    async (planId: string) => {
      setActivePlanId(planId);
      setView("dashboard");
      if (user) {
        setSyncStatus("syncing");
        const ok = await setRemoteActivePlan(planId);
        setSyncStatus(ok ? "synced" : "error");
      }
    },
    [user]
  );

  const handleDeletePlan = useCallback(
    async (planId: string) => {
      const remaining = plans.filter((p) => p.id !== planId);
      setPlans(remaining);
      if (activePlanId === planId) {
        const nextId = remaining[0]?.id ?? null;
        setActivePlanId(nextId);
        if (user && nextId) {
          await setRemoteActivePlan(nextId);
        }
      }
      if (remaining.length === 0) {
        setView("setup");
      }
      if (user) {
        setSyncStatus("syncing");
        const ok = await deleteRemotePlan(planId);
        setSyncStatus(ok ? "synced" : "error");
      }
    },
    [activePlanId, plans, user]
  );

  const handleSignOut = async () => {
    await signOut();
    const local = loadLocalState();
    setPlans(local.plans);
    setActivePlanId(local.activePlanId);
    setView(local.plans.length > 0 ? "dashboard" : "setup");
    setSyncStatus("offline");
  };

  const syncBadge = useMemo(() => {
    if (!user || syncStatus === "offline") {
      return {
        label: "Offline",
        classes:
          "bg-zinc-100 dark:bg-slate-800 text-[#71717A] dark:text-slate-400 border-[#E7E5E4] dark:border-slate-700",
      };
    }
    if (syncStatus === "syncing") {
      return {
        label: "Syncing",
        classes:
          "bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] border-[#4F46E5]/25",
      };
    }
    if (syncStatus === "error") {
      return {
        label: "Sync Error",
        classes:
          "bg-[#E11D48]/10 text-[#E11D48] dark:text-rose-400 border-[#E11D48]/25",
      };
    }
    return {
      label: "Synced",
      classes:
        "bg-[#059669]/10 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] border-[#059669]/25",
    };
  }, [user, syncStatus]);

  return (
    <div className="min-h-screen paper-studio-bg text-[#18181B] dark:text-[#F8FAFC] flex flex-col transition-colors duration-200">
      <header className="sticky top-0 z-30 border-b border-[#E7E5E4] dark:border-slate-800 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4F46E5] dark:bg-[#818CF8]" />
              <span className="text-sm font-extrabold tracking-tight text-[#18181B] dark:text-[#F8FAFC]">
                StudyPulse
              </span>
              <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8]">
                Paper Studio
              </span>
            </div>

            <nav className="flex items-center gap-1 p-1 rounded-xl bg-[#FAF8F5] dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700">
              <button
                type="button"
                disabled={!activePlan}
                onClick={() => setView("dashboard")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  view === "dashboard"
                    ? "bg-[#4F46E5] dark:bg-[#818CF8] text-white dark:text-slate-950 shadow-sm"
                    : "text-[#71717A] dark:text-slate-400 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
                }`}
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => setView("setup")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  view === "setup"
                    ? "bg-[#4F46E5] dark:bg-[#818CF8] text-white dark:text-slate-950 shadow-sm"
                    : "text-[#71717A] dark:text-slate-400 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
                }`}
              >
                New Plan
              </button>
              <button
                type="button"
                onClick={() => setView("plans")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  view === "plans"
                    ? "bg-[#4F46E5] dark:bg-[#818CF8] text-white dark:text-slate-950 shadow-sm"
                    : "text-[#71717A] dark:text-slate-400 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
                }`}
              >
                Saved Plans{plans.length > 0 ? ` (${plans.length})` : ""}
              </button>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {plans.length > 0 && (
              <select
                aria-label="Switch active study plan"
                value={activePlan?.id || ""}
                onChange={(e) => handleSelectPlan(e.target.value)}
                className="max-w-[190px] px-3 py-1.5 rounded-xl bg-[#FAF8F5] dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 text-xs font-medium text-[#18181B] dark:text-[#F8FAFC] focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8]"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              aria-label={theme === "light" ? "Switch to dark study mode" : "Switch to light paper mode"}
              className="p-2 rounded-xl bg-[#FAF8F5] dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 text-[#71717A] dark:text-slate-300 hover:text-[#18181B] dark:hover:text-[#F8FAFC] transition-colors"
            >
              {theme === "light" ? <MoonIcon className="w-4 h-4" /> : <SunIcon className="w-4 h-4" />}
            </button>

            {user ? (
              <div className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-xl bg-[#FAF8F5] dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700">
                <span className="text-xs font-medium text-[#18181B] dark:text-[#F8FAFC] max-w-[140px] truncate">
                  {user.email}
                </span>
                <span
                  className={`text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded-md border ${syncBadge.classes}`}
                >
                  {syncBadge.label}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign Out"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-[#71717A] dark:text-slate-300 hover:text-[#E11D48] dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                >
                  <LogOutIcon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 border border-[#4F46E5]/25 dark:border-[#818CF8]/30 text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:bg-[#4F46E5]/15 transition-colors"
              >
                <CloudIcon className="w-3.5 h-3.5" />
                <span>Sign In / Cloud Sync</span>
              </button>
            )}

            <a
              href="https://raghvendrasingh-01.github.io/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 text-xs font-medium text-[#71717A] dark:text-slate-300 hover:text-[#18181B] dark:hover:text-[#F8FAFC] transition-colors"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              <span>Back to Portfolio</span>
            </a>
          </div>
        </div>
      </header>

      {!user && !guestBannerDismissed && (
        <div className="border-b border-[#E7E5E4] dark:border-slate-800 bg-white/75 dark:bg-[#1E293B]/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-[#71717A] dark:text-slate-300">
              <span className="font-semibold text-[#18181B] dark:text-[#F8FAFC]">Guest Mode active:</span>{" "}
              Plans save automatically in your browser.{" "}
              <button
                type="button"
                onClick={() => openAuthModal("Sign in to enable Supabase cloud sync and PDF syllabus storage.")}
                className="font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline"
              >
                Sign in
              </button>{" "}
              to sync across devices &amp; upload syllabus PDFs.
            </p>
            <button
              type="button"
              onClick={() => setGuestBannerDismissed(true)}
              className="text-[11px] font-mono text-[#71717A] dark:text-slate-400 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {view === "setup" && (
          <SetupView
            onCreatePlan={handleCreatePlan}
            onLoadSamplePlan={handleLoadSamplePlan}
            onRequireAuth={(msg) => openAuthModal(msg)}
          />
        )}

        {view === "dashboard" && activePlan && (
          <DashboardView
            plan={activePlan}
            onUpdatePlan={handleUpdateActivePlan}
            onRequireAuth={(msg) => openAuthModal(msg)}
          />
        )}

        {view === "dashboard" && !activePlan && (
          <SetupView
            onCreatePlan={handleCreatePlan}
            onLoadSamplePlan={handleLoadSamplePlan}
            onRequireAuth={(msg) => openAuthModal(msg)}
          />
        )}

        {view === "plans" && (
          <SavedPlansView
            plans={plans}
            activePlanId={activePlan?.id ?? null}
            onSelectPlan={handleSelectPlan}
            onDeletePlan={handleDeletePlan}
            onNewPlan={() => setView("setup")}
            onLoadSamplePlan={handleLoadSamplePlan}
          />
        )}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthReason(undefined);
        }}
        reasonMessage={authReason}
      />
    </div>
  );
};

export default StudyPlanner;
