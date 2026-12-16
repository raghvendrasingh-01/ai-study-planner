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
        <div className="flex items-center justify-between gap-2 rounded-plate border border-line bg-paper/55 px-2.5 py-2">
          <a
            href={syllabusPdf.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-w-0 items-center gap-1.5 font-sans text-[10px] font-medium text-ink transition-colors hover:text-signal-deep"
          >
            <FileTextIcon className="h-3.5 w-3.5 shrink-0 text-signal-deep" />
            <span className="truncate">{syllabusPdf.name}</span>
            <ExternalLinkIcon className="h-3 w-3 shrink-0 opacity-55" />
          </a>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleTriggerUpload}
              disabled={status === "uploading"}
              title="Replace PDF"
              className="px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted transition-colors hover:text-ink"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={status === "uploading"}
              aria-label="Remove syllabus PDF"
              className="grid h-6 w-6 place-items-center rounded-plate border border-transparent text-muted transition-colors hover:border-ember/40 hover:text-ember"
            >
              <TrashIcon className="h-3 w-3" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleTriggerUpload}
            disabled={status === "uploading"}
            className={`inline-flex items-center gap-1.5 rounded-lens border border-dashed border-line bg-paper/35 font-sans font-medium text-muted transition-colors hover:border-signal/70 hover:text-signal-deep disabled:opacity-50 ${
              compact ? "px-2.5 py-1.5 text-[10px]" : "px-3 py-2 text-[11px]"
            }`}
          >
            <UploadIcon className="h-3 w-3" />
            <span>{status === "uploading" ? "Uploading PDF…" : "Attach syllabus PDF"}</span>
          </button>

          {!user && !compact && (
            <span className="font-sans text-[10px] text-muted">
              Sign-in required for cloud storage
            </span>
          )}
        </div>
      )}

      {status === "error" && message && (
        <p role="alert" className="font-sans text-[10px] text-ember">{message}</p>
      )}
      {status === "success" && message && (
        <p role="status" className="font-sans text-[10px] text-teal">{message}</p>
      )}
    </div>
  );
};
