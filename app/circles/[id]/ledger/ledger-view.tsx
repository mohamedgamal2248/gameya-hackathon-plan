"use client";
import { useEffect, useState } from "react";
import { Alert, Card, Spinner } from "@/components/ui";
import { backend } from "@/lib/backend";
import { memberName, type Member } from "@/lib/circle-data";
import { arabicError } from "@/lib/errors";
import { formatDateTime, formatMoney, formatNumber, shortHex } from "@/lib/format";
import { verifyLedger, type LedgerCheck, type LedgerRow } from "@/lib/ledger/verify";
import { useCircle } from "../circle-shell";

type Row = LedgerRow & { created_at: string };

function describe(e: Row, byMembership: Map<string, Member>, byUser: Map<string, Member>, cycleNo: Map<string, number>): string {
  const p = e.payload as Record<string, unknown>;
  const actor = memberName(byUser.get(e.actor_id ?? ""));
  const subject = memberName(byMembership.get(String(p.membership_id)));
  const cycle = p.cycle_id ? `شهر ${formatNumber(cycleNo.get(String(p.cycle_id)) ?? 0)}` : "";
  switch (e.event_type) {
    case "circle_created":
      return `${actor} عمل الجمعية بقسط ${formatMoney(Number(p.monthly_amount))} لـ ${formatNumber(Number(p.member_count))} أعضاء، واتعلنت بصمة القرعة.`;
    case "joined":
      return `${subject} انضم للجمعية${p.role === "organizer" ? " كمنظّم" : ""}.`;
    case "draw":
      return `${actor} عمل القرعة واتكشف الرقم السري. الترتيب اتقفل.`;
    case "payment_claimed":
      return `${subject} سجّل إنه دفع قسط ${cycle}${p.receipt_key ? " ورفع الإيصال" : ""}.`;
    case "payment_confirmed":
      return `${actor} أكد استلام قسط ${subject} عن ${cycle}.`;
    case "payment_rejected":
      return `${actor} قال إن قسط ${subject} عن ${cycle} موصلش.`;
    case "swap_requested":
      return `${actor} طلب يبدّل دوره مع ${memberName(byMembership.get(String(p.to_membership_id)))}.`;
    case "swap_accepted":
      return `${actor} وافق على طلب التبديل.`;
    case "swap_approved":
      return `اتعمل التبديل: ${memberName(byMembership.get(String(p.from_membership_id)))} بقى رقم ${formatNumber(Number(p.from_new_order))}، و${memberName(byMembership.get(String(p.to_membership_id)))} بقى رقم ${formatNumber(Number(p.to_new_order))}.`;
    case "swap_rejected":
      return `${actor} رفض طلب التبديل.`;
    case "swap_cancelled":
      return `${actor} لغى طلب التبديل.`;
    default:
      return e.event_type;
  }
}

export function LedgerView() {
  const { circle, members, cycles } = useCircle();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [check, setCheck] = useState<LedgerCheck | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const { data, error } = await backend().from("ledger_events").select("*").eq("circle_id", circle.id).order("id");
      if (error) return setError(arabicError(error));
      const list = data as Row[];
      setRows(list);
      setCheck(await verifyLedger(list));
    })();
  }, [circle.id]);

  if (error) return <Alert>{error}</Alert>;
  if (!rows) return <Spinner />;

  const byMembership = new Map(members.map((m) => [m.id, m]));
  const byUser = new Map(members.map((m) => [m.user_id, m]));
  const cycleNo = new Map(cycles.map((c) => [c.id, c.cycle_number]));

  return (
    <div className="space-y-4">
      {check?.ok ? (
        <Alert tone="success">
          ✅ السجل سليم: اتحققنا في المتصفح من بصمة كل حدث من الـ {formatNumber(check.count)} ومن ربطه باللي قبله. أي تعديل أو مسح كان هيبان.
        </Alert>
      ) : check ? (
        <Alert>⚠️ السجل اتلعب فيه عند الحدث رقم {formatNumber(check.failedAt)}.</Alert>
      ) : null}
      <Card className="!p-0 overflow-hidden">
        <ol>
          {[...rows].reverse().map((e) => (
            <li key={e.id} className="px-5 py-4 border-b border-ink/5 last:border-0">
              <p>{describe(e, byMembership, byUser, cycleNo)}</p>
              <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-ink/50">
                <span>{formatDateTime(e.created_at)}</span>
                <span className="ltr-code" title={e.hash}>
                  #{shortHex(e.hash, 6)}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
