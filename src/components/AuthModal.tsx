import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/55 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E7E5E4] dark:border-slate-700 shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#4F46E5]/10 dark:bg-[#818CF8]/15 text-[#4F46E5] dark:text-[#818CF8] flex items-center justify-center">
              <CloudIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#18181B] dark:text-[#F8FAFC]">
                Cloud Sync &amp; PDF Storage
              </h2>
              <p className="text-xs text-[#71717A] dark:text-slate-400">
                Sync plans across devices &amp; attach syllabus PDFs
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-lg text-[#71717A] hover:text-[#18181B] dark:text-slate-400 dark:hover:text-[#F8FAFC] hover:bg-zinc-100 dark:hover:bg-slate-800 transition-colors"
          >
            <CrossIcon className="w-4 h-4" />
          </button>
        </div>

        {reasonMessage && (
          <div className="rounded-xl bg-[#4F46E5]/8 dark:bg-[#818CF8]/10 border border-[#4F46E5]/25 dark:border-[#818CF8]/30 px-3.5 py-2.5 text-xs text-[#4F46E5] dark:text-[#818CF8] font-medium">
            {reasonMessage}
          </div>
        )}

        {!isConfigured && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            Running in local-only mode. Configure <span className="font-mono">VITE_SUPABASE_URL</span> and{" "}
            <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> in <span className="font-mono">.env</span> to enable Supabase cloud sync &amp; PDF uploads.
          </div>
        )}

        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError("");
              setNotice("");
            }}
            className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === "signin"
                ? "bg-white dark:bg-[#1E293B] text-[#18181B] dark:text-[#F8FAFC] shadow-sm"
                : "text-[#71717A] dark:text-slate-400"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError("");
              setNotice("");
            }}
            className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === "signup"
                ? "bg-white dark:bg-[#1E293B] text-[#18181B] dark:text-[#F8FAFC] shadow-sm"
                : "text-[#71717A] dark:text-slate-400"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "signup" && (
            <div>
              <label className="block text-xs font-medium text-[#71717A] dark:text-slate-400 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Raghvendra Singh"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-sm text-[#18181B] dark:text-[#F8FAFC] placeholder-[#71717A]/60 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#71717A] dark:text-slate-400 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-sm text-[#18181B] dark:text-[#F8FAFC] placeholder-[#71717A]/60 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#71717A] dark:text-slate-400 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-sm text-[#18181B] dark:text-[#F8FAFC] placeholder-[#71717A]/60 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#818CF8]"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-[#E11D48]/10 border border-[#E11D48]/30 px-3 py-2 text-xs text-[#E11D48] dark:text-rose-400">
              {error}
            </div>
          )}

          {notice && (
            <div className="rounded-xl bg-[#059669]/10 border border-[#059669]/30 px-3 py-2 text-xs text-[#059669] dark:text-[#34D399]">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] dark:bg-[#818CF8] dark:hover:bg-[#6366F1] text-white dark:text-slate-950 font-semibold text-sm transition-colors disabled:opacity-50"
          >
            {submitting
              ? "Connecting..."
              : mode === "signin"
              ? "Sign In with Email"
              : "Create Cloud Account"}
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <div className="w-full border-t border-[#E7E5E4] dark:border-slate-700" />
          <span className="px-2.5 bg-white dark:bg-[#1E293B] text-[11px] font-mono uppercase text-[#71717A] dark:text-slate-400">
            or
          </span>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogle}
          className="w-full py-2.5 rounded-xl bg-[#FAF8F5] dark:bg-slate-900 border border-[#E7E5E4] dark:border-slate-700 text-sm font-semibold text-[#18181B] dark:text-[#F8FAFC] hover:border-[#4F46E5]/50 dark:hover:border-[#818CF8]/50 transition-colors disabled:opacity-50"
        >
          Continue with Google OAuth
        </button>

        <p className="text-[11px] text-center text-[#71717A] dark:text-slate-400">
          You can always keep using StudyPulse offline in Guest Mode with localStorage.
        </p>
      </div>
    </div>
  );
};
