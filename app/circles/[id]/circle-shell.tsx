"use client";
import Link from "next/link";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { useParams, usePathname } from "next/navigation";
import { RequireAuth } from "@/components/auth";
import { Alert, Badge, Spinner } from "@/components/ui";
import { loadCircle, type CircleBundle, type Member } from "@/lib/circle-data";
import { arabicError } from "@/lib/errors";
import { formatMoney, formatNumber } from "@/lib/format";

type CircleContextValue = CircleBundle & { me: Member; isOrganizer: boolean; reload: () => Promise<void> };
const CircleContext = createContext<CircleContextValue | null>(null);

export function useCircle(): CircleContextValue {
  const value = use(CircleContext);
  if (!value) throw new Error("useCircle outside CircleShell");
  return value;
}

const statusLabel = { forming: "بتتجمع", active: "شغالة", completed: "خلصت" } as const;

function Loader({ userId, children }: { userId: string; children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const [bundle, setBundle] = useState<CircleBundle | null | undefined>(undefined);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      setBundle(await loadCircle(id));
    } catch (e) {
      setError(arabicError(e as { code?: string; message?: string }));
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the circle once per id
    void reload();
  }, [reload]);

  if (error) return <Alert>{error}</Alert>;
  if (bundle === undefined) return <Spinner />;
  if (bundle === null) return <Alert>الجمعية دي مش موجودة، أو انت مش عضو فيها.</Alert>;

  const me = bundle.members.find((m) => m.user_id === userId)!;
  const { circle } = bundle;
  const base = `/circles/${circle.id}`;
  const tabs = [
    { href: base, label: "الشهر الحالي" },
    { href: `${base}/schedule`, label: "ترتيب القبض" },
    { href: `${base}/verify-draw`, label: "تحقق من القرعة" },
    { href: `${base}/ledger`, label: "السجل" },
  ];

  return (
    <CircleContext value={{ ...bundle, me, isOrganizer: circle.organizer_id === userId, reload }}>
      <div className="mb-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold text-brand-900">{circle.name}</h1>
          <Badge tone={circle.status === "active" ? "confirmed" : "pending"}>{statusLabel[circle.status]}</Badge>
        </div>
        <p className="mt-1 text-ink/60">
          {formatMoney(circle.monthly_amount)} شهرياً · {formatNumber(circle.member_count)} أعضاء · القبض{" "}
          {formatMoney(circle.monthly_amount * circle.member_count)}
        </p>
      </div>
      <nav className="mb-6">
        <ul className="grid grid-cols-4 border-b border-ink/10 text-center text-sm sm:text-base">
          {tabs.map((t) => {
            const active = pathname === t.href;
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`block px-1 py-2.5 font-medium border-b-2 -mb-px leading-tight ${
                    active ? "border-brand-700 text-brand-800" : "border-transparent text-ink/60 hover:text-ink"
                  }`}
                >
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {children}
    </CircleContext>
  );
}

export function CircleShell({ children }: { children: ReactNode }) {
  return <RequireAuth>{({ userId }) => <Loader userId={userId}>{children}</Loader>}</RequireAuth>;
}
