import React, { useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { deleteSyllabusPDF, uploadSyllabusPDF } from "../lib/supabase";
import { UploadedPDF } from "../utils/scheduler";
import { ExternalLinkIcon, FileTextIcon, TrashIcon, UploadIcon } from "./Icons";

interface SubjectPdfControlProps {
  subjectId: string;
  syllabusPdf?: UploadedPDF;
  onChangePdf: (pdf: UploadedPDF | undefined) => void;
  onRequireAuth: (message: string) => void;
  compact?: boolean;
}

export const SubjectPdfControl: React.FC<SubjectPdfControlProps> = ({
  subjectId,
  syllabusPdf,
  onChangePdf,
  onRequireAuth,
  compact = false,
}) => {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleTriggerUpload = () => {
    if (!user) {
      onRequireAuth("Sign in to upload syllabus PDFs securely to Supabase Storage.");
      return;
    }
    inputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!user) {
      onRequireAuth("Sign in to upload syllabus PDFs securely to Supabase Storage.");
      return;
    }

    setStatus("uploading");
    setMessage("Uploading PDF...");
    const result = await uploadSyllabusPDF(file, subjectId);

    if (result.success && result.data) {
      if (syllabusPdf?.path) {
        await deleteSyllabusPDF(syllabusPdf.path);
      }
      onChangePdf(result.data);
      setStatus("success");
      setMessage("Uploaded");
      window.setTimeout(() => {
        setStatus("idle");
        setMessage("");
      }, 2500);
    } else {
      setStatus("error");
      setMessage(result.error || "Upload failed");
    }
  };

  const handleRemove = async () => {
    if (!syllabusPdf) return;
    setStatus("uploading");
    setMessage("Removing...");
    if (user && syllabusPdf.path) {
      await deleteSyllabusPDF(syllabusPdf.path);
    }
    onChangePdf(undefined);
    setStatus("idle");
    setMessage("");
  };

  return (
    <div className="space-y-1.5">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileChange}
        className="hidden"
      />

      {syllabusPdf ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#4F46E5]/8 dark:bg-[#818CF8]/10 border border-[#4F46E5]/25 dark:border-[#818CF8]/30 px-2.5 py-1.5">
          <a
            href={syllabusPdf.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-w-0 text-xs font-medium text-[#4F46E5] dark:text-[#818CF8] hover:underline"
          >
            <FileTextIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{syllabusPdf.name}</span>
            <ExternalLinkIcon className="w-3 h-3 shrink-0" />
          </a>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleTriggerUpload}
              disabled={status === "uploading"}
              title="Replace PDF"
              className="px-2 py-0.5 rounded-md text-[11px] font-medium text-[#71717A] hover:text-[#18181B] dark:text-slate-300 dark:hover:text-white transition-colors"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={status === "uploading"}
              aria-label="Remove syllabus PDF"
              className="p-1 rounded-md text-[#71717A] hover:text-[#E11D48] dark:text-slate-400 dark:hover:text-rose-400 transition-colors"
            >
              <TrashIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleTriggerUpload}
            disabled={status === "uploading"}
            className={`inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#E7E5E4] dark:border-slate-600 bg-[#FAF8F5] dark:bg-slate-900/70 text-[#71717A] dark:text-slate-300 hover:border-[#4F46E5] dark:hover:border-[#818CF8] hover:text-[#4F46E5] dark:hover:text-[#818CF8] transition-colors disabled:opacity-50 ${
              compact ? "px-2.5 py-1 text-[11px] font-medium" : "px-3 py-1.5 text-xs font-medium"
            }`}
          >
            <UploadIcon className="w-3.5 h-3.5" />
            <span>{status === "uploading" ? "Uploading PDF..." : "Attach Syllabus PDF"}</span>
          </button>

          {!user && !compact && (
            <span className="text-[11px] text-[#71717A] dark:text-slate-400">
              Sign in required for cloud PDF storage
            </span>
          )}
        </div>
      )}

      {status === "error" && message && (
        <p className="text-[11px] text-[#E11D48] dark:text-rose-400">{message}</p>
      )}
      {status === "success" && message && (
        <p className="text-[11px] text-[#059669] dark:text-[#34D399]">{message}</p>
      )}
    </div>
  );
};
