import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { User, Session, AuthChangeEvent } from "@supabase/supabase-js";
import {
  supabase,
  isSupabaseConfigured,
  getUserProfile,
  upsertUserProfile,
  type UserProfile,
} from "../lib/supabase";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  initialized: boolean;
  isConfigured: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, fullName?: string) => Promise<{ needsConfirmation: boolean }>;
  signInWithGoogle: (redirectTo?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [initialized, setInitialized] = useState(!isSupabaseConfigured);

  const syncUserProfile = useCallback(async (authUser: User) => {
    try {
      let userProfile = await getUserProfile();
      if (!userProfile) {
        const metadata = authUser.user_metadata;
        userProfile = await upsertUserProfile({
          id: authUser.id,
          email: authUser.email || "",
          full_name: metadata?.full_name || metadata?.name || "",
          avatar_url: metadata?.avatar_url || metadata?.picture || "",
        });
      }
      setProfile(userProfile);
    } catch {
      setProfile({
        id: authUser.id,
        email: authUser.email || "",
        full_name: authUser.user_metadata?.full_name || authUser.user_metadata?.name || null,
        avatar_url: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await syncUserProfile(user);
    }
  }, [user, syncUserProfile]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setInitialized(true);
      return;
    }

    const client = supabase;
    let mounted = true;
    let authSubscription: { unsubscribe: () => void } | null = null;
    let initialStateHandled = false;

    const initializeAuth = async () => {
      try {
        const {
          data: { subscription },
        } = client.auth.onAuthStateChange(
          async (event: AuthChangeEvent, currentSession: Session | null) => {
            if (!mounted) return;
            setSession(currentSession);
            setUser(currentSession?.user ?? null);

            if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
              if (currentSession?.user) {
                syncUserProfile(currentSession.user).catch(() => undefined);
              }
            } else if (event === "SIGNED_OUT") {
              setProfile(null);
            }

            setLoading(false);
            setInitialized(true);
            initialStateHandled = true;
          }
        );

        authSubscription = subscription;

        const {
          data: { session: initialSession },
        } = await client.auth.getSession();

        if (!initialStateHandled && mounted) {
          setSession(initialSession);
          setUser(initialSession?.user ?? null);

          if (initialSession?.user) {
            syncUserProfile(initialSession.user).catch(() => undefined);
          }

          setLoading(false);
          setInitialized(true);
        }
      } catch {
        if (mounted) {
          setLoading(false);
          setInitialized(true);
        }
      }
    };

    initializeAuth();

    return () => {
      mounted = false;
      if (authSubscription) {
        authSubscription.unsubscribe();
      }
    };
  }, [syncUserProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      throw new Error("Supabase is not configured.");
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, fullName?: string) => {
      if (!supabase) {
        throw new Error("Supabase is not configured.");
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName?.trim() || undefined,
          },
        },
      });
      if (error) throw error;
      return {
        needsConfirmation: !data.session,
      };
    },
    []
  );

  const signInWithGoogle = useCallback(async (redirectTo?: string) => {
    if (!supabase) {
      throw new Error("Supabase is not configured.");
    }
    const target = redirectTo
      ? `${window.location.origin}${redirectTo}`
      : window.location.href.split("#")[0];
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: target,
        skipBrowserRedirect: false,
      },
    });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setProfile(null);
    setUser(null);
    setSession(null);
  }, []);

  const value: AuthContextType = {
    user,
    session,
    profile,
    loading,
    initialized,
    isConfigured: isSupabaseConfigured,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signOut,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
