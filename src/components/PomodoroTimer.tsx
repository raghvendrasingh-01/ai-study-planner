import React, { useEffect, useRef, useState } from "react";
import { StudyTask, Subject } from "../utils/scheduler";
import { CrossMark, Eyebrow, SignalDot } from "./Editorial";
import {
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from "./Icons";

interface PomodoroTimerProps {
  focusedTask: StudyTask | null;
  focusedSubject?: Subject;
  onCompleteTask: (taskId: string) => void;
}

const playCompletionChime = () => {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.6);
    });
  } catch {
    return;
  }
};

export const PomodoroTimer: React.FC<PomodoroTimerProps> = ({
  focusedTask,
  focusedSubject,
  onCompleteTask,
}) => {
  const [mode, setMode] = useState<"task" | "25" | "45" | "break">("25");
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoComplete, setAutoComplete] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const completedRef = useRef(false);

  useEffect(() => {
    if (focusedTask) {
      const secs = Math.max(60, focusedTask.duration * 60);
      setMode("task");
      setTotalSeconds(secs);
      setSecondsLeft(secs);
      setRunning(false);
      completedRef.current = false;
    }
  }, [focusedTask?.id, focusedTask?.duration]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          if (!completedRef.current) {
            completedRef.current = true;
            window.setTimeout(() => setAnnouncement("Timer complete. Session ready."), 0);
            if (soundEnabled) playCompletionChime();
            if (autoComplete && focusedTask && !focusedTask.completed && mode !== "break") {
              onCompleteTask(focusedTask.id);
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, soundEnabled, autoComplete, focusedTask, mode, onCompleteTask]);

  const applyPreset = (preset: "task" | "25" | "45" | "break") => {
    setRunning(false);
    setAnnouncement("");
    completedRef.current = false;
    setMode(preset);
    let mins = 25;
    if (preset === "45") mins = 45;
    else if (preset === "break") mins = 5;
    else if (preset === "task" && focusedTask) mins = focusedTask.duration;
    const secs = mins * 60;
    setTotalSeconds(secs);
    setSecondsLeft(secs);
  };

  const resetTimer = () => {
    setRunning(false);
    setAnnouncement("");
    completedRef.current = false;
    setSecondsLeft(totalSeconds);
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;

  const size = 206;
  const stroke = 3;
  const radius = (size - stroke * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <section className="night-scope relative overflow-hidden rounded-panel border border-bone-fixed/10 bg-night text-bone-fixed shadow-[0_40px_110px_-60px_rgb(7_15_24/0.9)]">
      <div className="sky pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="starfield pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div className="noise-overlay pointer-events-none absolute inset-0" />
      <div className="relative">
        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
        <div className="flex items-start justify-between gap-3 border-b border-bone-fixed/10 px-5 py-4">
          <div>
            <Eyebrow className="flex items-center gap-2 whitespace-nowrap !text-bone-fixed/60">
              <CrossMark className="text-signal" />
              Focus instrument
            </Eyebrow>
            <h3 className="mt-2 font-display text-[26px] leading-none tracking-[-0.02em] text-bone-fixed">
              Study timer.
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-lens border border-bone-fixed/12 px-2.5 py-1.5 font-sans text-[9px] font-medium text-bone-fixed/60 xl:inline-flex">
              <SignalDot pulse={running} />
              {running ? "Live" : "Standby"}
            </span>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? "Mute completion chime" : "Enable completion chime"}
              className="grid h-8 w-8 place-items-center rounded-plate border border-bone-fixed/15 text-bone-fixed/60 transition-colors hover:border-signal/60 hover:text-signal"
            >
              {soundEnabled ? (
                <VolumeOnIcon className="h-3.5 w-3.5" />
              ) : (
                <VolumeOffIcon className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        <div className="px-5 pt-4">
          {focusedTask ? (
            <div className="rounded-plate border border-signal/25 bg-signal/[0.055] px-3.5 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 font-sans text-[9px] font-semibold uppercase tracking-[0.16em] text-signal">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: focusedSubject?.color || "#f0b64b" }}
                  />
                  <span className="truncate">{focusedSubject?.name ?? "Active mission"}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-bone-fixed/60 tabular-nums">
                  {focusedTask.duration}m
                </span>
              </div>
              <p className="mt-1.5 truncate text-[13px] font-medium text-bone-fixed">
                {focusedTask.topic}
              </p>
            </div>
          ) : (
            <div className="rounded-plate border border-dashed border-bone-fixed/15 px-3.5 py-3 font-sans text-[10px] leading-relaxed text-bone-fixed/60">
              Select <span className="text-bone-fixed/75">Focus</span> on a mission to load its
              duration.
            </div>
          )}
        </div>

        <div className="flex flex-col items-center px-5 pb-2 pt-6">
          <div
            className="relative flex items-center justify-center"
            style={{ width: size, height: size }}
          >
            <div
              className={`absolute inset-5 rounded-full blur-2xl ${
                mode === "break" ? "bg-teal/20" : "bg-signal/20"
              }`}
              aria-hidden="true"
            />
            <div className="dial-ticks absolute inset-0 rounded-full opacity-70" aria-hidden="true" />
            <svg width={size} height={size} className="relative -rotate-90">
              <defs>
                <linearGradient id="focus-arc" x1="0%" y1="0%" x2="100%" y2="100%">
                  {mode === "break" ? (
                    <>
                      <stop offset="0%" stopColor="#63d3ba" />
                      <stop offset="100%" stopColor="#85a7ff" />
                    </>
                  ) : (
                    <>
                      <stop offset="0%" stopColor="#f0b64b" />
                      <stop offset="62%" stopColor="#f0b64b" />
                      <stop offset="100%" stopColor="#f2795a" />
                    </>
                  )}
                </linearGradient>
              </defs>
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius - 10}
                className="stroke-bone-fixed/[0.08]"
                strokeWidth={1}
                strokeDasharray="1 6"
                fill="transparent"
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                className="stroke-bone-fixed/20"
                strokeWidth={stroke}
                fill="transparent"
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke="url(#focus-arc)"
                strokeWidth={stroke}
                strokeLinecap="round"
                fill="transparent"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{
                  transition: "stroke-dashoffset 0.35s ease",
                  filter: "drop-shadow(0 0 6px rgb(240 182 75 / 0.35))",
                }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-[42px] font-medium leading-none tracking-[-0.05em] tabular-nums text-bone-fixed">
                {formattedTime}
              </span>
              <span className="mt-3 flex items-center gap-2 font-sans text-[9px] font-semibold uppercase tracking-[0.22em] text-bone-fixed/60">
                <span className="h-1 w-1 rounded-full bg-signal" aria-hidden="true" />
                {mode === "break" ? "Recovery" : running ? "In session" : "Ready"}
                <span className="text-bone-fixed/20">/</span>
                {mode === "task" ? "Task" : mode === "break" ? "5 min" : `${mode} min`}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 px-5 pt-4">
          {(
            [
              { id: "25", label: "25m" },
              { id: "45", label: "45m" },
              { id: "break", label: "5m break" },
            ] as const
          ).map((preset) => {
            const active = mode === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                aria-pressed={active}
                className={`rounded-lens border px-2 py-2 font-sans text-[10px] font-semibold transition-colors ${
                  active
                    ? "border-transparent bg-signal text-ink-fixed"
                    : "border-bone-fixed/10 bg-transparent text-bone-fixed/60 hover:border-bone-fixed/25 hover:text-bone-fixed/80"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {focusedTask && (
          <div className="px-5 pt-1.5">
            <button
              type="button"
              onClick={() => applyPreset("task")}
              aria-pressed={mode === "task"}
              className={`w-full rounded-lens border px-2 py-2 font-sans text-[10px] font-medium transition-colors ${
                mode === "task"
                  ? "border-signal/40 bg-signal/10 text-signal"
                  : "border-bone-fixed/10 text-bone-fixed/60 hover:border-bone-fixed/25 hover:text-bone-fixed/75"
              }`}
            >
              Task block / {focusedTask.duration} min
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 px-5 pb-4 pt-4">
          <button
            type="button"
            onClick={() => {
              if (secondsLeft === 0) {
                completedRef.current = false;
                setSecondsLeft(totalSeconds);
              }
              setRunning((r) => !r);
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-plate border border-transparent bg-signal py-3 font-sans text-[12px] font-semibold text-ink-fixed shadow-[0_16px_34px_-18px_rgb(240_182_75/0.8)] transition-colors hover:brightness-[1.06]"
          >
            {running ? <PauseIcon className="h-3.5 w-3.5" /> : <PlayIcon className="h-3.5 w-3.5" />}
            <span>{running ? "Pause session" : secondsLeft === 0 ? "Restart" : "Start focus"}</span>
          </button>
          <button
            type="button"
            onClick={resetTimer}
            aria-label="Reset timer"
            className="grid h-[44px] w-[44px] place-items-center rounded-plate border border-bone-fixed/12 text-bone-fixed/60 transition-colors hover:border-bone-fixed/30 hover:text-bone-fixed"
          >
            <RotateCcwIcon className="h-4 w-4" />
          </button>
        </div>

        <label className="flex cursor-pointer select-none items-start gap-2.5 border-t border-bone-fixed/10 px-5 py-3.5 font-sans text-[10px] leading-relaxed text-bone-fixed/60">
          <input
            type="checkbox"
            checked={autoComplete}
            onChange={(e) => setAutoComplete(e.target.checked)}
            className="almanac-check mt-0.5"
          />
          <span>Auto-clear the focused mission when the timer completes</span>
        </label>
      </div>
    </section>
  );
};
