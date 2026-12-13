"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth";

export function SessionMenu() {
  const { state, signOut } = useAuth();
  const router = useRouter();

  if (state.status === "loading") return <span className="text-white/60 text-sm">…</span>;
  if (state.status === "signed-out") {
    return (
      <Link href="/sign-in" className="rounded-lg bg-white/10 px-4 py-2 font-medium hover:bg-white/20">
        تسجيل الدخول
      </Link>
    );
  }
  return (
    <nav className="flex items-center gap-1 sm:gap-3 text-sm sm:text-base">
      <Link href="/circles" className="rounded-lg px-3 py-2 hover:bg-white/10">
        جمعياتي
      </Link>
      <Link href="/profile" className="rounded-lg px-3 py-2 hover:bg-white/10 hidden sm:inline">
        {state.status === "ready" ? state.profile.display_name : "حسابي"}
      </Link>
      <button
        className="rounded-lg px-3 py-2 hover:bg-white/10"
        onClick={async () => {
          await signOut();
          router.push("/");
        }}
      >
        خروج
      </button>
    </nav>
  );
}
