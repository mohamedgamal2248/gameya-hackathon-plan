"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/auth";
import { Alert, Badge, Card, LinkButton, PageTitle, Spinner } from "@/components/ui";
import { backend } from "@/lib/backend";
import { arabicError } from "@/lib/errors";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";

type Row = {
  role: string;
  payout_order: number | null;
  circles: { id: string; name: string; monthly_amount: number; member_count: number; start_date: string; status: string };
};

const statusLabel: Record<string, string> = { forming: "بتتجمع", active: "شغالة", completed: "خلصت" };

function CircleList() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const { data: s } = await backend().auth.getSession();
      const { data, error } = await backend()
        .from("memberships")
        .select("role, payout_order, circles(id, name, monthly_amount, member_count, start_date, status)")
        .eq("user_id", s.session!.user.id)
        .order("joined_at", { ascending: false });
      if (error) setError(arabicError(error));
      else setRows(data as unknown as Row[]);
    })();
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!rows) return <Spinner />;
  if (rows.length === 0) {
    return (
      <Card className="text-center py-10">
        <p className="text-lg">لسه مفيش جمعيات.</p>
        <p className="text-ink/60 mt-1">اعمل جمعية جديدة، أو افتح رابط الدعوة اللي جالك على واتساب.</p>
        <LinkButton href="/circles/new" className="mt-5" variant="gold">
          ابدأ جمعية
        </LinkButton>
      </Card>
    );
  }
  return (
    <ul className="space-y-3">
      {rows.map(({ circles: c, role, payout_order }) => (
        <li key={c.id}>
          <Link href={`/circles/${c.id}`} className="block">
            <Card className="hover:border-brand-200 hover:shadow transition">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-brand-900">{c.name}</h2>
                  <p className="text-ink/60 mt-1">
                    {formatMoney(c.monthly_amount)} شهرياً · {formatNumber(c.member_count)} أعضاء · من {formatDate(c.start_date)}
                  </p>
                </div>
                <div className="flex gap-2">
                  {role === "organizer" && <Badge tone="neutral">أنت المنظّم</Badge>}
                  <Badge tone={c.status === "active" ? "confirmed" : "pending"}>{statusLabel[c.status]}</Badge>
                </div>
              </div>
              {payout_order && <p className="mt-3 text-brand-700 font-semibold">دورك في القبض: رقم {formatNumber(payout_order)}</p>}
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function CirclesPage() {
  return (
    <RequireAuth>
      {() => (
        <>
          <PageTitle title="جمعياتي" action={<LinkButton href="/circles/new">+ جمعية جديدة</LinkButton>} />
          <CircleList />
        </>
      )}
    </RequireAuth>
  );
}
