import React, { useEffect, useRef, useState } from "react";
import { StudyTask, Subject } from "../utils/scheduler";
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
    completedRef.current = false;
    setSecondsLeft(totalSeconds);
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;

  const size = 188;
  const stroke = 7;
  const radius = (size - stroke * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#4F46E5] dark:text-[#818CF8]">
            Focus Pomodoro
          </p>
          <h3 className="text-base font-bold text-[#18181B] dark:text-[#F8FAFC]">
            Study Timer
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setSoundEnabled((s) => !s)}
          aria-label={soundEnabled ? "Mute completion chime" : "Enable completion chime"}
          className="p-2 rounded-lg bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-[#71717A] dark:text-slate-400 hover:text-[#18181B] dark:hover:text-[#F8FAFC] transition-colors"
        >
          {soundEnabled ? <VolumeOnIcon className="w-4 h-4" /> : <VolumeOffIcon className="w-4 h-4" />}
        </button>
      </div>

      {focusedTask ? (
        <div className="mb-4 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#4F46E5] dark:text-[#818CF8] truncate">
              {focusedSubject?.name ?? "Active Mission"}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[#71717A] dark:text-slate-400">
              {focusedTask.duration}m
            </span>
          </div>
          <p className="text-xs text-[#18181B] dark:text-[#F8FAFC] font-medium truncate">
            {focusedTask.topic}
          </p>
        </div>
      ) : (
        <div className="mb-4 rounded-xl bg-[#FAF8F5] dark:bg-slate-900/60 border border-dashed border-[#E7E5E4] dark:border-slate-700 px-3 py-2.5 text-xs text-[#71717A] dark:text-slate-400">
          Click <span className="text-[#18181B] dark:text-[#F8FAFC] font-semibold">Focus</span> on any mission to load its duration.
        </div>
      )}

      <div className="flex flex-col items-center my-3">
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              className="stroke-[#E7E5E4] dark:stroke-slate-700"
              strokeWidth={stroke}
              fill="transparent"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              className={
                mode === "break"
                  ? "stroke-[#059669] dark:stroke-[#34D399]"
                  : "stroke-[#4F46E5] dark:stroke-[#818CF8]"
              }
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: "stroke-dashoffset 0.35s ease" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono tabular-nums text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#F8FAFC]">
              {formattedTime}
            </span>
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#71717A] dark:text-slate-400 mt-1">
              {mode === "break" ? "Break" : running ? "Focusing" : "Ready"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mt-4">
        <button
          type="button"
          onClick={() => applyPreset("25")}
          className={`py-1.5 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
            mode === "25"
              ? "bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] border-[#4F46E5]/40 dark:border-[#818CF8]/40 font-semibold"
              : "bg-[#FAF8F5] dark:bg-slate-900 text-[#71717A] dark:text-slate-400 border-[#E7E5E4] dark:border-slate-700 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
          }`}
        >
          25m
        </button>
        <button
          type="button"
          onClick={() => applyPreset("45")}
          className={`py-1.5 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
            mode === "45"
              ? "bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] border-[#4F46E5]/40 dark:border-[#818CF8]/40 font-semibold"
              : "bg-[#FAF8F5] dark:bg-slate-900 text-[#71717A] dark:text-slate-400 border-[#E7E5E4] dark:border-slate-700 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
          }`}
        >
          45m
        </button>
        <button
          type="button"
          onClick={() => applyPreset("break")}
          className={`py-1.5 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
            mode === "break"
              ? "bg-[#059669]/10 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] border-[#059669]/40 dark:border-[#34D399]/40 font-semibold"
              : "bg-[#FAF8F5] dark:bg-slate-900 text-[#71717A] dark:text-slate-400 border-[#E7E5E4] dark:border-slate-700 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
          }`}
        >
          5m Break
        </button>
      </div>

      {focusedTask && (
        <button
          type="button"
          onClick={() => applyPreset("task")}
          className={`mt-2 w-full py-1.5 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
            mode === "task"
              ? "bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] border-[#4F46E5]/40 dark:border-[#818CF8]/40 font-semibold"
              : "bg-[#FAF8F5] dark:bg-slate-900 text-[#71717A] dark:text-slate-400 border-[#E7E5E4] dark:border-slate-700 hover:text-[#18181B] dark:hover:text-[#F8FAFC]"
          }`}
        >
          Task Block ({focusedTask.duration}m)
        </button>
      )}

      <div className="flex items-center gap-2 mt-4">
        <button
          type="button"
          onClick={() => {
            if (secondsLeft === 0) {
              completedRef.current = false;
              setSecondsLeft(totalSeconds);
            }
            setRunning((r) => !r);
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold bg-[#4F46E5] hover:bg-[#4338CA] dark:bg-[#818CF8] dark:hover:bg-[#6366F1] text-white dark:text-slate-950 transition-colors"
        >
          {running ? <PauseIcon className="w-4 h-4" /> : <PlayIcon className="w-4 h-4" />}
          <span>{running ? "Pause" : secondsLeft === 0 ? "Restart" : "Start Focus"}</span>
        </button>
        <button
          type="button"
          onClick={resetTimer}
          aria-label="Reset timer"
          className="p-2.5 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-[#71717A] dark:text-slate-400 hover:text-[#18181B] dark:hover:text-[#F8FAFC] transition-colors"
        >
          <RotateCcwIcon className="w-4 h-4" />
        </button>
      </div>

      <label className="mt-3.5 flex items-center gap-2.5 text-xs text-[#71717A] dark:text-slate-400 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={autoComplete}
          onChange={(e) => setAutoComplete(e.target.checked)}
          className="w-4 h-4 rounded accent-[#059669] dark:accent-[#34D399]"
        />
        <span>Auto-complete focused task when timer finishes</span>
      </label>
    </div>
  );
};
