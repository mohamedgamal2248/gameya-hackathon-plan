"use client";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { backend } from "@/lib/backend";
import { Spinner } from "./ui";

export type Profile = { id: string; display_name: string; phone: string | null };
type AuthState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "needs-profile"; userId: string; email?: string; name?: string }
  | { status: "ready"; userId: string; email?: string; profile: Profile };

type AuthContextValue = { state: AuthState; refresh: () => Promise<void>; signOut: () => Promise<void> };
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const refresh = useCallback(async () => {
    // Creating the client here also completes a redirect sign-in (email verification link)
    // on whatever page the browser lands on.
    const b = backend();
    const { data } = await b.auth.getSession();
    const user = data.session?.user;
    if (!user) return setState({ status: "signed-out" });
    const { data: profile } = await b.from("profiles").select("id, display_name, phone").eq("id", user.id).maybeSingle();
    if (!profile) return setState({ status: "needs-profile", userId: user.id, email: user.email, name: user.name });
    setState({ status: "ready", userId: user.id, email: user.email, profile: profile as Profile });
  }, []);

  const signOut = useCallback(async () => {
    await backend().auth.signOut();
    setState({ status: "signed-out" });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the session once on mount
    void refresh();
  }, [refresh]);

  return <AuthContext value={{ state, refresh, signOut }}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error("useAuth outside AuthProvider");
  return value;
}

/** Renders children only for a signed-in user with a profile; otherwise sends them to sign in or onboarding. */
export function RequireAuth({ children }: { children: (ctx: { userId: string; profile: Profile }) => ReactNode }) {
  const { state } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    if (state.status === "signed-out") router.replace(`/sign-in?next=${next}`);
    if (state.status === "needs-profile") router.replace(`/onboarding?next=${next}`);
  }, [state.status, router, pathname]);

  if (state.status !== "ready") return <Spinner />;
  return <>{children({ userId: state.userId, profile: state.profile })}</>;
}
