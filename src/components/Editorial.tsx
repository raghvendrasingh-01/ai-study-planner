import React from "react";

type Tone = "signal" | "ink" | "ember" | "cobalt" | "teal" | "amber" | "magenta";

const barTones: Record<Tone, string> = {
  signal: "bg-signal",
  ink: "bg-ink",
  ember: "bg-ember",
  cobalt: "bg-cobalt",
  teal: "bg-teal",
  amber: "bg-amber",
  magenta: "bg-magenta",
};

const textTones: Record<Tone, string> = {
  signal: "text-signal-deep",
  ink: "text-ink",
  ember: "text-ember",
  cobalt: "text-cobalt",
  teal: "text-teal",
  amber: "text-amber",
  magenta: "text-magenta",
};

export const Eyebrow: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => <p className={`eyebrow ${className}`}>{children}</p>;

export const CrossMark: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span
    aria-hidden="true"
    className={`crosshair inline-block h-3.5 w-3.5 shrink-0 text-signal ${className}`}
  />
);

export const SignalDot: React.FC<{
  tone?: Tone;
  pulse?: boolean;
  className?: string;
}> = ({ tone = "signal", pulse = false, className = "" }) => (
  <span
    aria-hidden="true"
    className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${barTones[tone]} ${
      pulse ? "animate-blink" : ""
    } ${tone === "signal" ? "shadow-[0_0_8px_1px_rgb(var(--signal)/0.55)]" : ""} ${className}`}
  />
);

export const ProgressBar: React.FC<{
  value: number;
  tone?: Tone;
  className?: string;
  trackClassName?: string;
  ticks?: boolean;
  label?: string;
}> = ({
  value,
  tone = "ink",
  className = "",
  trackClassName = "bg-line/40",
  ticks = false,
  label,
}) => {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={label}
      className={`relative h-1.5 w-full overflow-hidden rounded-full ${trackClassName} ${className}`}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-700 ease-out ${barTones[tone]}`}
        style={{
          width: `${clamped}%`,
          boxShadow:
            tone === "signal" || tone === "cobalt"
              ? `0 0 10px 0 rgb(var(--${tone}) / 0.45)`
              : undefined,
        }}
      />
      {ticks && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "repeating-linear-gradient(to right, transparent 0 7px, rgb(var(--paper)) 7px 8px)",
          }}
        />
      )}
    </div>
  );
};

export const StatCell: React.FC<{
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: Tone;
  className?: string;
}> = ({ label, value, sub, tone = "ink", className = "" }) => (
  <div className={`min-w-0 px-4 py-4 sm:px-5 ${className}`}>
    <p className="eyebrow truncate">{label}</p>
    <p
      className={`mt-2 font-mono text-2xl font-semibold leading-none tracking-tight tabular-nums ${textTones[tone]}`}
    >
      {value}
    </p>
    {sub ? <div className="mt-2 text-[11px] leading-relaxed text-muted">{sub}</div> : null}
  </div>
);

export const StatusStamp: React.FC<{
  children: React.ReactNode;
  tone?: "signal" | "ink" | "ember";
  className?: string;
}> = ({ children, tone = "ink", className = "" }) => {
  const styles =
    tone === "signal"
      ? "border-signal/60 bg-signal text-ink-fixed"
      : tone === "ember"
      ? "border-ember/50 bg-ember/10 text-ember"
      : "border-ink/80 bg-ink text-paper";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-plate border px-2 py-1 font-sans text-[9px] font-bold uppercase tracking-[0.16em] ${styles} ${className}`}
    >
      {children}
    </span>
  );
};

export const Meter: React.FC<{
  label: React.ReactNode;
  value: React.ReactNode;
  percent: number;
  tone: Tone;
  className?: string;
}> = ({ label, value, percent, tone, className = "" }) => (
  <div className={`space-y-1.5 ${className}`}>
    <div className="flex items-baseline justify-between gap-2 font-sans text-[10px] font-medium tracking-[0.02em]">
      <span className={textTones[tone]}>{label}</span>
      <span className="text-muted tabular-nums">{value}</span>
    </div>
    <ProgressBar value={percent} tone={tone} label={typeof label === "string" ? label : undefined} />
  </div>
);
