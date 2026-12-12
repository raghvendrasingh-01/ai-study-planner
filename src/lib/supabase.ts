import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { UploadedPDF } from "../utils/scheduler";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
        storageKey: "study-planner-auth",
      },
    })
  : null;

export type { UploadedPDF };

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  name: string;
  topics: string[];
  difficulty: "easy" | "medium" | "hard";
  color: string;
  syllabusNote?: string;
  syllabusPdf?: UploadedPDF;
}

export interface Task {
  id: string;
  subjectId: string;
  topic: string;
  duration: number;
  type: "learn" | "revision";
  reviewStage?: number;
  completed: boolean;
  skipped: boolean;
  date: string;
}

export interface StudyPlanData {
  subjects: Subject[];
  tasks: Task[];
  dailyStudyTime: number;
  generatedAt: string;
  streak: number;
  lastStudyDate: string;
  totalCompleted: number;
}

export interface StudyPlanDB {
  id: string;
  user_id: string;
  name: string;
  plan_data: StudyPlanData;
  exam_date: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  user_id: string;
  plan_id: string | null;
  role: "user" | "assistant" | "system";
  content: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export const SYLLABUS_BUCKET = "syllabus-pdfs";

export interface PDFUploadResult {
  success: boolean;
  data?: UploadedPDF;
  error?: string;
}

export async function getUserProfile(): Promise<UserProfile | null> {
  try {
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from("user_profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      return null;
    }

    return data as UserProfile;
  } catch {
    return null;
  }
}

export async function upsertUserProfile(profile: {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
}): Promise<UserProfile | null> {
  try {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("user_profiles")
      .upsert(
        {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name || null,
          avatar_url: profile.avatar_url || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
      .select()
      .single();

    if (error) return null;
    return data as UserProfile;
  } catch {
    return null;
  }
}

export async function getUserStudyPlans(): Promise<StudyPlanDB[]> {
  try {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("user_study_plans")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) return [];
    return (data || []) as StudyPlanDB[];
  } catch {
    return [];
  }
}

export async function getStudyPlanById(planId: string): Promise<StudyPlanDB | null> {
  try {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("user_study_plans")
      .select("*")
      .eq("id", planId)
      .single();

    if (error) return null;
    return data as StudyPlanDB;
  } catch {
    return null;
  }
}

export async function createStudyPlan(plan: {
  name: string;
  plan_data: StudyPlanData;
  exam_date?: string;
}): Promise<StudyPlanDB | null> {
  try {
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from("user_study_plans")
      .insert({
        user_id: user.id,
        name: plan.name,
        plan_data: plan.plan_data,
        exam_date: plan.exam_date || null,
        is_active: false,
      })
      .select()
      .single();

    if (error) return null;
    return data as StudyPlanDB;
  } catch {
    return null;
  }
}

export async function updateStudyPlan(
  planId: string,
  updates: Partial<{
    name: string;
    plan_data: StudyPlanData;
    exam_date: string;
    is_active: boolean;
  }>
): Promise<StudyPlanDB | null> {
  try {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("user_study_plans")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", planId)
      .select()
      .single();

    if (error) return null;
    return data as StudyPlanDB;
  } catch {
    return null;
  }
}

export async function deleteStudyPlan(planId: string): Promise<boolean> {
  try {
    if (!supabase) return false;
    const { error } = await supabase
      .from("user_study_plans")
      .delete()
      .eq("id", planId);

    return !error;
  } catch {
    return false;
  }
}

export async function setActivePlan(planId: string): Promise<boolean> {
  try {
    if (!supabase) return false;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;

    await supabase
      .from("user_study_plans")
      .update({ is_active: false })
      .eq("user_id", user.id);

    const { error } = await supabase
      .from("user_study_plans")
      .update({ is_active: true })
      .eq("id", planId);

    return !error;
  } catch {
    return false;
  }
}

export async function saveChatMessage(message: {
  plan_id?: string;
  role: "user" | "assistant" | "system";
  content: string;
  metadata?: Record<string, unknown>;
}): Promise<ChatMessage | null> {
  try {
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from("chat_history")
      .insert({
        user_id: user.id,
        plan_id: message.plan_id || null,
        role: message.role,
        content: message.content,
        metadata: message.metadata || {},
      })
      .select()
      .single();

    if (error) return null;
    return data as ChatMessage;
  } catch {
    return null;
  }
}

export async function getChatHistory(planId?: string, limit = 50): Promise<ChatMessage[]> {
  try {
    if (!supabase) return [];
    let query = supabase
      .from("chat_history")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(limit);

    if (planId) {
      query = query.eq("plan_id", planId);
    }

    const { data, error } = await query;
    if (error) return [];
    return (data || []) as ChatMessage[];
  } catch {
    return [];
  }
}

export async function uploadSyllabusPDF(
  file: File,
  subjectId: string
): Promise<PDFUploadResult> {
  try {
    if (!supabase) {
      return {
        success: false,
        error: "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
      };
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return {
        success: false,
        error: "Please sign in to upload syllabus PDFs to cloud storage.",
      };
    }

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return {
        success: false,
        error: "Only PDF files are allowed.",
      };
    }

    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return {
        success: false,
        error: "File size must be less than 10MB.",
      };
    }

    const timestamp = Date.now();
    const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const filePath = `${user.id}/${subjectId}/${timestamp}_${sanitizedFileName}`;

    const { data, error } = await supabase.storage
      .from(SYLLABUS_BUCKET)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      return {
        success: false,
        error: error.message || "Failed to upload PDF.",
      };
    }

    const { data: urlData } = supabase.storage
      .from(SYLLABUS_BUCKET)
      .getPublicUrl(data.path);

    return {
      success: true,
      data: {
        name: file.name,
        url: urlData.publicUrl,
        path: data.path,
        uploadedAt: new Date().toISOString(),
      },
    };
  } catch {
    return {
      success: false,
      error: "An unexpected error occurred during upload.",
    };
  }
}

export async function deleteSyllabusPDF(filePath: string): Promise<boolean> {
  try {
    if (!supabase) return false;
    const { error } = await supabase.storage
      .from(SYLLABUS_BUCKET)
      .remove([filePath]);
    return !error;
  } catch {
    return false;
  }
}
