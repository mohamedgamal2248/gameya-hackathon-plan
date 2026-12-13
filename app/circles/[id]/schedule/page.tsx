"use client";
import { Alert, Badge, Card } from "@/components/ui";
import { currentCycleNumber, memberName } from "@/lib/circle-data";
import { formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { useCircle } from "../circle-shell";

export default function SchedulePage() {
  const { circle, members, cycles, payments, me } = useCircle();
  if (circle.status === "forming") {
    return <Alert tone="info">ترتيب القبض هيظهر هنا بعد القرعة.</Alert>;
  }
  const current = currentCycleNumber(cycles);
  const byId = new Map(members.map((m) => [m.id, m]));

  return (
    <Card className="!p-0 overflow-hidden">
      <ol>
        {cycles.map((c) => {
          const m = byId.get(c.recipient_membership_id);
          const cp = payments.filter((p) => p.cycle_id === c.id);
          const done = cp.filter((p) => p.status === "confirmed").length;
          const isMine = m?.id === me.id;
          return (
            <li
              key={c.id}
              className={`flex items-center gap-4 px-5 py-4 border-b border-ink/5 last:border-0 ${
                c.cycle_number === current ? "bg-gold-100/60" : isMine ? "bg-brand-50" : ""
              }`}
            >
              <span className="shrink-0 size-10 rounded-full bg-brand-700 text-white font-bold grid place-items-center">
                {formatNumber(c.cycle_number)}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold">
                  {memberName(m)} {isMine && <span className="text-brand-700">(انت)</span>}
                </p>
                <p className="text-sm text-ink/60">
                  {formatMonth(c.due_date)} · {formatMoney(circle.monthly_amount * circle.member_count)}
                </p>
              </div>
              <div className="text-left">
                {c.cycle_number === current && <Badge tone="claimed">الشهر الحالي</Badge>}
                <p className="text-sm text-ink/60 mt-1">
                  اتحصّل {formatNumber(done)}/{formatNumber(cp.length)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
