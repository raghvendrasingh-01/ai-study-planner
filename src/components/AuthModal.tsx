import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { CrossMark, Eyebrow, SignalDot } from "./Editorial";
import { CloudIcon, CrossIcon } from "./Icons";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  reasonMessage?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  reasonMessage,
}) => {
  const { isConfigured, signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return undefined;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    const getFocusable = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((el) => el.offsetParent !== null);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const previouslyFocused = restoreFocusRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => {
      dialogRef.current?.querySelector<HTMLInputElement>('input[type="email"]')?.focus();
    }, 0);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!isConfigured) {
      setError(
        "Supabase keys are not configured in this environment. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable cloud auth and storage."
      );
      return;
    }

    if (!email.trim() || password.length < 6) {
      setError("Enter a valid email and a password of at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        await signInWithEmail(email, password);
        onClose();
      } else {
        const res = await signUpWithEmail(email, password, fullName);
        if (res.needsConfirmation) {
          setNotice("Check your inbox to confirm your email address, then sign in.");
        } else {
          onClose();
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authentication failed.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setNotice("");
    if (!isConfigured) {
      setError(
        "Supabase keys are not configured in this environment. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
      );
      return;
    }
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google sign-in failed.";
      setError(msg);
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-night/85 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="relative my-auto w-full max-w-lg overflow-hidden rounded-panel border border-line bg-paper shadow-[0_50px_120px_-40px_rgba(0,0,0,0.85)]"
      >
        <div className="night-scope relative overflow-hidden border-b border-bone-fixed/10 bg-night px-5 py-5 text-bone-fixed">
          <div className="sky pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="starfield pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
          <div className="noise-overlay pointer-events-none absolute inset-0" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-signal/30 bg-signal/[0.08] text-signal">
                <CloudIcon className="h-5 w-5" />
              </span>
              <div>
                <Eyebrow className="flex items-center gap-2 !text-bone-fixed/60">
                  <CrossMark className="text-signal" />
                  Cloud access / secure channel
                </Eyebrow>
                <h2
                  id="auth-title"
                  className="mt-2 font-display text-[30px] leading-none tracking-[-0.02em] text-bone-fixed"
                >
                  Carry the archive.
                </h2>
                <p className="mt-2 font-sans text-[10px] leading-relaxed text-bone-fixed/60">
                  Sync plans across devices — attach PDF syllabi
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close authentication modal"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-plate border border-bone-fixed/15 text-bone-fixed/50 transition-colors hover:border-bone-fixed/40 hover:text-bone-fixed"
            >
              <CrossIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {reasonMessage && (
            <div className="rounded-plate border border-signal/30 bg-signal/[0.09] px-3 py-2.5">
              <p className="font-sans text-[11px] leading-relaxed text-signal-deep">
                {reasonMessage}
              </p>
            </div>
          )}

          {!isConfigured && (
            <div className="rounded-plate border border-amber/40 bg-amber/[0.08] px-3 py-2.5 text-[12px] leading-relaxed text-amber">
              Running in local-only mode. Configure{" "}
              <span className="font-mono">VITE_SUPABASE_URL</span> and{" "}
              <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> in{" "}
              <span className="font-mono">.env</span> to enable cloud sync and PDF uploads.
            </div>
          )}

          <div
            className="grid grid-cols-2 gap-1 rounded-lens border border-line bg-paper-deep/40 p-1"
            role="group"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              aria-pressed={mode === "signin"}
              onClick={() => {
                setMode("signin");
                setError("");
                setNotice("");
              }}
              className={`rounded-lens py-2.5 font-sans text-[11px] font-semibold transition-colors ${
                mode === "signin"
                  ? "bg-ink text-paper"
                  : "text-muted hover:text-ink"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={mode === "signup"}
              onClick={() => {
                setMode("signup");
                setError("");
                setNotice("");
              }}
              className={`rounded-lens py-2.5 font-sans text-[11px] font-semibold transition-colors ${
                mode === "signup"
                  ? "bg-ink text-paper"
                  : "text-muted hover:text-ink"
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "signup" && (
              <div>
                <label htmlFor="auth-name" className="field-label">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Raghvendra Singh"
                  className="field"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="field-label">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
                className="field"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="field-label">
                  Password
                </label>
                <span className="mb-2 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                  Min. 6 characters
                </span>
              </div>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="field"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-plate border border-ember/40 bg-ember/[0.08] px-3 py-2 text-[12px] leading-relaxed text-ember"
              >
                <SignalDot tone="ember" className="mt-1" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-plate border border-teal/40 bg-teal/[0.08] px-3 py-2 text-[12px] leading-relaxed text-teal"
              >
                <SignalDot tone="teal" className="mt-1" />
                <span>{notice}</span>
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn btn-primary w-full !py-3">
              {submitting
                ? "Connecting…"
                : mode === "signin"
                ? "Sign in with email"
                : "Create cloud account"}
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-line" />
            <span className="absolute bg-paper px-2.5 font-sans text-[10px] text-muted">or</span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogle}
            className="btn btn-outline w-full !py-2.5"
          >
            Continue with Google
          </button>

          <p className="text-center font-sans text-[10px] leading-relaxed text-muted">
            Guest mode remains available — plans stay in this browser.
          </p>
        </div>
      </div>
    </div>
  );
};
