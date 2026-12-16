import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AuthModal } from "../components/AuthModal";
import { DashboardView } from "../components/DashboardView";
import { CrossMark, SignalDot } from "../components/Editorial";
import {
  ArrowUpRightIcon,
  BookOpenIcon,
  CalendarIcon,
  CloudIcon,
  LayersIcon,
  LogOutIcon,
  MoonIcon,
  PlusIcon,
  SunIcon,
} from "../components/Icons";
import { SavedPlansView } from "../components/SavedPlansView";
import { SetupView } from "../components/SetupView";
import { useAuth } from "../context/AuthContext";
import ShinyText from "../components/reactbits/ShinyText";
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

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  shortLabel: string;
  index: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Observatory", shortLabel: "Today", index: "01", icon: CalendarIcon },
  { id: "setup", label: "Chart a course", shortLabel: "Chart", index: "02", icon: PlusIcon },
  { id: "plans", label: "Archive", shortLabel: "Files", index: "03", icon: LayersIcon },
];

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
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#070d16" : "#e7e9e2");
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

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [view]);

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

  const sync = useMemo(() => {
    if (!user || syncStatus === "offline") {
      return { label: "Local mode", dot: "bg-bone-fixed/30" };
    }
    if (syncStatus === "syncing") {
      return { label: "Syncing", dot: "bg-signal animate-blink" };
    }
    if (syncStatus === "error") {
      return { label: "Sync error", dot: "bg-ember" };
    }
    return { label: "Cloud synced", dot: "bg-teal" };
  }, [user, syncStatus]);

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    []
  );

  return (
    <div className="flex min-h-screen flex-col text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-plate focus:border focus:border-signal focus:bg-night focus:px-4 focus:py-2 focus:font-sans focus:text-[12px] focus:font-semibold focus:text-bone-fixed"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40">
        <div className="night-scope relative border-b border-bone-fixed/10 bg-night/95 text-bone-fixed shadow-[0_22px_50px_-34px_rgba(0,0,0,0.85)] backdrop-blur-xl">
          <div
            className="starfield pointer-events-none absolute inset-0 opacity-30"
            aria-hidden="true"
          />
          <div className="relative mx-auto flex h-[68px] w-full max-w-[1500px] items-center justify-between gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setView(activePlan ? "dashboard" : "setup")}
              className="group flex min-w-0 items-center gap-3 text-left"
              aria-label="Study Planner home"
            >
              <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-signal/30 bg-signal/[0.07] text-signal transition-colors group-hover:border-signal/70">
                <OrbitMark className="h-5 w-5" />
              </span>
              <span className="min-w-0 leading-none">
                <span className="block truncate font-display text-[26px] leading-none tracking-[-0.02em] text-bone-fixed">
                  Study{" "}
                  <ShinyText
                    text="Planner"
                    color="#f3eee1"
                    shineColor="#f0b64b"
                    speed={3.6}
                    trigger="hover"
                    className="italic"
                  />
                </span>
                <span className="mt-1.5 hidden font-sans text-[8px] uppercase tracking-[0.34em] text-bone-fixed/55 lg:block">
                  The exam observatory
                </span>
              </span>
            </button>

            <nav
              className="hidden h-10 items-center gap-0.5 rounded-lens border border-bone-fixed/10 bg-bone-fixed/[0.05] p-1 md:flex"
              aria-label="Primary"
            >
              {NAV_ITEMS.map((item) => {
                const disabled = item.id === "dashboard" && !activePlan;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setView(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`relative inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-lens px-3 font-sans text-[11px] font-semibold tracking-[0.01em] transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                      active
                        ? "bg-bone-fixed text-ink-fixed shadow-[0_10px_24px_-16px_rgba(0,0,0,0.9)]"
                        : "text-bone-fixed/55 hover:bg-bone-fixed/[0.06] hover:text-bone-fixed"
                    }`}
                  >
                    <span
                      className={`font-mono text-[8px] tracking-[0.1em] ${
                        active ? "text-ink-fixed/80" : "text-bone-fixed/55"
                      }`}
                    >
                      {item.index}
                    </span>
                    <span className="hidden lg:inline">{item.label}</span>
                    <span className="lg:hidden">{item.shortLabel}</span>
                    {item.id === "plans" && plans.length > 0 && (
                      <span
                        className={`grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[8px] leading-none ${
                          active ? "bg-ink-fixed/15 text-ink-fixed" : "bg-bone-fixed/10 text-bone-fixed/60"
                        }`}
                      >
                        {plans.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {plans.length > 0 && (
                <div className="relative hidden md:block">
                  <select
                    aria-label="Switch active study plan"
                    value={activePlan?.id || ""}
                    onChange={(e) => handleSelectPlan(e.target.value)}
                    className="almanac-select h-9 w-[168px] rounded-plate border border-bone-fixed/12 bg-bone-fixed/[0.05] px-2.5 pr-7 font-sans text-[11px] font-medium text-bone-fixed/80 transition-colors hover:border-bone-fixed/25 focus:border-signal/60 focus-visible:ring-2 focus-visible:ring-signal/50 xl:w-[196px]"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-bone-fixed/60">
                    <ChevronMark />
                  </span>
                </div>
              )}

              <span
                role="status"
                aria-live="polite"
                className="hidden items-center gap-2 font-sans text-[10px] text-bone-fixed/55 xl:flex"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${sync.dot}`} aria-hidden="true" />
                {sync.label}
                <span className="text-bone-fixed/20">/</span>
                {todayLabel}
              </span>

              <button
                type="button"
                onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
                aria-label={
                  theme === "light" ? "Switch to night chart" : "Switch to day chart"
                }
                title={theme === "light" ? "Night chart" : "Day chart"}
                className="grid h-9 w-9 place-items-center rounded-plate border border-bone-fixed/12 text-bone-fixed/60 transition-colors hover:border-signal/50 hover:text-signal"
              >
                {theme === "light" ? <MoonIcon className="h-4 w-4" /> : <SunIcon className="h-4 w-4" />}
              </button>

              {user ? (
                <div className="flex items-center gap-1.5">
                  <span className="hidden max-w-[136px] items-center gap-2 rounded-plate border border-bone-fixed/12 bg-bone-fixed/[0.04] px-2.5 py-2 font-sans text-[10px] text-bone-fixed/55 xl:flex">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${sync.dot}`} aria-hidden="true" />
                    <span className="truncate">{user.email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title="Sign out"
                    aria-label="Sign out"
                    className="grid h-9 w-9 place-items-center rounded-plate border border-bone-fixed/12 text-bone-fixed/55 transition-colors hover:border-ember/60 hover:text-ember"
                  >
                    <LogOutIcon className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal()}
                  aria-label="Cloud sync"
                  className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-plate border border-bone-fixed/15 px-2.5 font-sans text-[11px] font-semibold text-bone-fixed/80 transition-colors hover:border-signal/50 hover:text-signal sm:px-3"
                >
                  <CloudIcon className="h-4 w-4" />
                  <span className="hidden lg:inline">Cloud sync</span>
                </button>
              )}

              <a
                href="https://raghvendrasingh-01.github.io/"
                className="hidden h-9 w-9 place-items-center rounded-plate border border-bone-fixed/12 text-bone-fixed/55 transition-colors hover:border-signal/50 hover:text-signal xl:inline-flex"
                aria-label="Back to portfolio"
                title="Back to portfolio"
              >
                <ArrowUpRightIcon className="h-4 w-4" />
              </a>
            </div>
          </div>

          {plans.length > 0 && (
            <div className="relative flex items-center gap-2 border-t border-bone-fixed/10 px-4 py-2 md:hidden">
              <span className="font-sans text-[9px] font-semibold uppercase tracking-[0.18em] text-bone-fixed/50">
                Course
              </span>
              <div className="relative min-w-0 flex-1">
                <select
                  aria-label="Switch active study plan"
                  value={activePlan?.id || ""}
                  onChange={(e) => handleSelectPlan(e.target.value)}
                  className="almanac-select h-8 w-full rounded-plate border border-bone-fixed/10 bg-bone-fixed/[0.04] px-2 pr-6 font-sans text-[11px] font-medium text-bone-fixed/75 focus:border-signal/60 focus-visible:ring-2 focus-visible:ring-signal/50"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-bone-fixed/60">
                  <ChevronMark />
                </span>
              </div>
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 font-sans text-[10px] text-bone-fixed/55"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${sync.dot}`} aria-hidden="true" />
                {sync.label}
              </span>
            </div>
          )}
        </div>
      </header>

      {!user && !guestBannerDismissed && (
        <div className="border-b border-line bg-paper-deep/55">
          <div className="mx-auto flex w-full max-w-[1500px] items-start gap-3 px-4 py-2.5 sm:items-center sm:px-6">
            <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-signal font-mono text-[9px] font-bold text-ink-fixed sm:mt-0">
              G
            </span>
            <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-muted sm:text-[13px]">
              <span className="mr-2 font-sans text-[9px] font-semibold uppercase tracking-[0.18em] text-ink/80">
                Guest mode
              </span>
              Plans stay in this browser.{" "}
              <button
                type="button"
                onClick={() =>
                  openAuthModal("Sign in to enable Supabase cloud sync and PDF syllabus storage.")
                }
                className="font-medium text-ink underline decoration-signal decoration-2 underline-offset-4 hover:text-signal-deep"
              >
                Enable cloud sync
              </button>{" "}
              to carry your archive across devices and attach syllabus PDFs.
            </p>
            <button
              type="button"
              onClick={() => setGuestBannerDismissed(true)}
              className="shrink-0 rounded-plate border border-transparent px-2 py-1 font-sans text-[10px] font-medium text-muted transition-colors hover:border-line hover:text-ink"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main id="main" tabIndex={-1} className="relative flex-1">
        <div
          key={view}
          className="animate-page-in mx-auto w-full max-w-[1500px] px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-12"
          data-view={view}
        >

          {view === "setup" && (
            <SetupView
              onCreatePlan={handleCreatePlan}
              onLoadSamplePlan={handleLoadSamplePlan}
              onRequireAuth={(msg) => openAuthModal(msg)}
            />
          )}

          {view === "dashboard" && activePlan && (
            <DashboardView
              key={activePlan.id}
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
        </div>
      </main>

      <footer className="night-scope relative mt-8 overflow-hidden border-t border-bone-fixed/10 bg-night text-bone-fixed">
        <div
          className="starfield pointer-events-none absolute inset-0 opacity-40"
          aria-hidden="true"
        />
        <div
          className="sky-grid pointer-events-none absolute inset-0 opacity-30"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid w-full max-w-[1500px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.55fr_1fr_1fr] md:py-16">
          <div>
            <p className="eyebrow flex items-center gap-2 !text-bone-fixed/60">
              <CrossMark />
              Colophon / observing log
            </p>
            <p className="mt-5 font-display text-[clamp(2.4rem,4vw,3.4rem)] leading-[0.95] tracking-[-0.02em] text-bone-fixed">
              Study deliberately.
              <br />
              <span className="italic text-signal">Arrive prepared.</span>
            </p>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-bone-fixed/50">
              A plotting instrument for the long haul — your syllabus, your intervals, your
              archive.
            </p>
          </div>

          <div>
            <p className="eyebrow !text-bone-fixed/60">Protocol</p>
            <ul className="mt-4 space-y-2.5 text-[13px] leading-relaxed text-bone-fixed/60">
              <li className="flex items-start gap-2.5">
                <SignalDot className="mt-1.5" /> Adaptive load balancing
              </li>
              <li className="flex items-start gap-2.5">
                <SignalDot className="mt-1.5" /> 1–3–7 spaced repetition
              </li>
              <li className="flex items-start gap-2.5">
                <SignalDot className="mt-1.5" /> Local-first plan archive
              </li>
            </ul>
          </div>

          <div>
            <p className="eyebrow !text-bone-fixed/60">Connect</p>
            <div className="mt-4 flex flex-col items-start gap-3">
              <a
                href="https://raghvendrasingh-01.github.io/"
                className="link-line !text-bone-fixed/60 hover:!text-signal"
                target="_blank"
                rel="noopener noreferrer"
              >
                Portfolio <ArrowUpRightIcon className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => openAuthModal("Sign in to enable Supabase cloud sync.")}
                className="link-line !text-bone-fixed/60 hover:!text-signal"
              >
                <CloudIcon className="h-3 w-3" /> Cloud access
              </button>
              <button
                type="button"
                onClick={() => setView("setup")}
                className="link-line !text-bone-fixed/60 hover:!text-signal"
              >
                <BookOpenIcon className="h-3 w-3" /> New course
              </button>
            </div>
          </div>
        </div>
        <div className="relative border-t border-bone-fixed/10">
          <div className="mx-auto flex w-full max-w-[1500px] flex-wrap items-center justify-between gap-2 px-4 py-4 font-sans text-[10px] text-bone-fixed/50 sm:px-6">
            <span>© {new Date().getFullYear()} Study Planner</span>
            <span className="hidden sm:inline">An observatory for deep work</span>
            <span className="font-mono text-[9px] tracking-[0.14em]">CHART REV / 3.0</span>
          </div>
        </div>
      </footer>

      <div className="h-24 md:hidden" aria-hidden="true" />

      <nav
        aria-label="Primary mobile"
        className="night-scope fixed inset-x-3 bottom-3 z-40 md:hidden [padding-bottom:env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-3 gap-1 rounded-[20px] border border-bone-fixed/12 bg-night/95 p-1.5 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl">
          {NAV_ITEMS.map((item) => {
            const disabled = item.id === "dashboard" && !activePlan;
            const active = view === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => setView(item.id)}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                className={`relative flex flex-col items-center gap-1 rounded-[14px] px-2 py-2.5 font-sans text-[10px] font-medium tracking-[0.02em] transition-colors disabled:opacity-30 ${
                  active
                    ? "bg-bone-fixed text-ink-fixed"
                    : "text-bone-fixed/55 hover:bg-bone-fixed/[0.06] hover:text-bone-fixed"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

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

const OrbitMark: React.FC<{ className?: string }> = ({ className = "h-5 w-5" }) => (
  <svg
    aria-hidden="true"
    className={className}
    viewBox="0 0 40 40"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
  >
    <circle cx="20" cy="20" r="13.5" opacity="0.35" strokeDasharray="1 4" strokeLinecap="round" />
    <ellipse cx="20" cy="20" rx="18" ry="6.8" transform="rotate(-28 20 20)" opacity="0.85" />
    <circle cx="20" cy="20" r="3.4" fill="currentColor" stroke="none" />
    <circle cx="33.5" cy="11.5" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

const ChevronMark: React.FC = () => (
  <svg
    aria-hidden="true"
    className="h-3 w-3"
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
  >
    <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
  </svg>
);

export default StudyPlanner;
