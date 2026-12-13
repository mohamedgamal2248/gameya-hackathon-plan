import Link from "next/link";
import { SessionMenu } from "./session-menu";

export function SiteHeader() {
  return (
    <header className="bg-brand-800 text-white">
      <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 text-xl font-bold">
          <Logo />
          جمعيتي
        </Link>
        <SessionMenu />
      </div>
    </header>
  );
}

export function Logo({ className = "size-8" }: { className?: string }) {
  // A circle of hands passing a coin: everyone pays in, one takes out, in turn.
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="15" fill="#f2b93b" />
      <circle cx="16" cy="16" r="10" fill="none" stroke="#084735" strokeWidth="2.5" strokeDasharray="5 3" />
      <circle cx="16" cy="16" r="4.5" fill="#084735" />
    </svg>
  );
}
