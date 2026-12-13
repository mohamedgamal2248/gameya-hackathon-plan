"use client";
import { useState } from "react";
import { Alert, Badge, Button, Card } from "@/components/ui";
import { backend } from "@/lib/backend";
import { currentCycleNumber, memberName, type Member } from "@/lib/circle-data";
import { arabicError } from "@/lib/errors";
import { formatMoney, formatMonth, formatNumber, formatPercent, todayInCairo } from "@/lib/format";
import { useCircle } from "../circle-shell";

export function ScheduleView() {
  const { circle, members, cycles, payments, me } = useCircle();
  if (circle.status === "forming") {
    return <Alert tone="info">ترتيب القبض هيظهر هنا بعد القرعة.</Alert>;
  }
  const current = currentCycleNumber(cycles);
  const byId = new Map(members.map((m) => [m.id, m]));

  return (
    <div className="space-y-5">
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
      <SwapPanel />
      <ReliabilityCard />
    </div>
  );
}

function SwapPanel() {
  const { circle, members, cycles, swaps, me, isOrganizer, reload } = useCircle();
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const today = todayInCairo();
  const dueOf = (m: Member) => cycles.find((c) => c.recipient_membership_id === m.id)?.due_date ?? "";
  const isFuture = (m: Member) => dueOf(m) > today;
  const byId = new Map(members.map((m) => [m.id, m]));
  const open = swaps.filter((s) => s.status === "awaiting_peer" || s.status === "awaiting_organizer");
  const candidates = members.filter((m) => m.id !== me.id && isFuture(m)).sort((a, b) => (a.payout_order ?? 0) - (b.payout_order ?? 0));

  async function call(fn: string, args: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const { error } = await backend().rpc(fn, args);
    setBusy(false);
    if (error) return setError(arabicError(error));
    setTarget("");
    await reload();
  }

  const describe = (fromId: string, toId: string) => {
    const a = byId.get(fromId)!;
    const b = byId.get(toId)!;
    return `${memberName(a)} (رقم ${formatNumber(a.payout_order ?? 0)}) ⇄ ${memberName(b)} (رقم ${formatNumber(b.payout_order ?? 0)})`;
  };

  return (
    <Card>
      <h2 className="text-lg font-bold text-brand-900">تبديل الأدوار</h2>
      <p className="mt-1 text-ink/60">
        محتاج تقبض بدري أو تأخر دورك؟ اطلب تبديل مع عضو تاني. التبديل بيتم بموافقتك وموافقته وموافقة المنظّم، وبيتسجل في السجل. القرعة الأصلية فاضلة
        زي ما هي وتقدر تتحقق منها.
      </p>

      {open.length > 0 && (
        <ul className="mt-4 space-y-3">
          {open.map((s) => {
            const mineOut = s.from_membership_id === me.id;
            const mineIn = s.to_membership_id === me.id;
            return (
              <li key={s.id} className="rounded-xl border border-gold-400/40 bg-gold-100/40 p-4">
                <p className="font-medium">{describe(s.from_membership_id, s.to_membership_id)}</p>
                <p className="text-sm text-ink/60 mt-1">
                  {s.status === "awaiting_peer" ? `مستني موافقة ${memberName(byId.get(s.to_membership_id))}` : "مستني موافقة المنظّم"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {mineIn && s.status === "awaiting_peer" && (
                    <>
                      <Button disabled={busy} onClick={() => call("respond_swap", { p_request_id: s.id, p_accept: true })}>
                        موافق
                      </Button>
                      <Button variant="danger" disabled={busy} onClick={() => call("respond_swap", { p_request_id: s.id, p_accept: false })}>
                        لأ
                      </Button>
                    </>
                  )}
                  {isOrganizer && s.status === "awaiting_organizer" && (
                    <>
                      <Button disabled={busy} onClick={() => call("decide_swap", { p_request_id: s.id, p_approve: true })}>
                        اعتمد التبديل
                      </Button>
                      <Button variant="danger" disabled={busy} onClick={() => call("decide_swap", { p_request_id: s.id, p_approve: false })}>
                        ارفض
                      </Button>
                    </>
                  )}
                  {mineOut && (
                    <Button variant="ghost" disabled={busy} onClick={() => call("cancel_swap", { p_request_id: s.id })}>
                      الغي الطلب
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {circle.status === "active" && isFuture(me) && candidates.length > 0 && !open.some((s) => s.from_membership_id === me.id || s.to_membership_id === me.id) && (
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="flex-1 rounded-xl border border-ink/15 bg-white px-4 py-3"
            aria-label="العضو اللي عايز تبدّل معاه"
          >
            <option value="">اختار العضو…</option>
            {candidates.map((m) => (
              <option key={m.id} value={m.id}>
                {memberName(m)} · دور {formatNumber(m.payout_order ?? 0)} ({formatMonth(dueOf(m))})
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            disabled={!target || busy}
            onClick={() => call("request_swap", { p_circle_id: circle.id, p_to_membership_id: target })}
          >
            اطلب تبديل
          </Button>
        </div>
      )}
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
    </Card>
  );
}

/** "درجة الالتزام": share of a member's already-due installments that the organizer confirmed. */
function ReliabilityCard() {
  const { members, cycles, payments } = useCircle();
  const today = todayInCairo();
  const dueCycles = new Set(cycles.filter((c) => c.due_date < today).map((c) => c.id));
  if (dueCycles.size === 0) return null;
  const rows = members
    .map((m) => {
      const due = payments.filter((p) => p.membership_id === m.id && dueCycles.has(p.cycle_id));
      const ok = due.filter((p) => p.status === "confirmed").length;
      return { m, ratio: due.length ? ok / due.length : 1, ok, total: due.length };
    })
    .sort((a, b) => b.ratio - a.ratio);

  return (
    <Card>
      <h2 className="text-lg font-bold text-brand-900">درجة الالتزام</h2>
      <p className="mt-1 text-ink/60 text-sm">نسبة الأقساط اللي معادها عدّى واتأكد وصولها، لكل عضو.</p>
      <ul className="mt-3 space-y-2">
        {rows.map(({ m, ratio, ok, total }) => (
          <li key={m.id} className="flex items-center gap-3">
            <span className="w-24 truncate">{memberName(m)}</span>
            <div className="flex-1 h-2 rounded-full bg-brand-50 overflow-hidden">
              <div className={`h-full ${ratio >= 0.8 ? "bg-brand-500" : ratio >= 0.5 ? "bg-gold-400" : "bg-red-400"}`} style={{ width: `${ratio * 100}%` }} />
            </div>
            <span className="text-sm text-ink/70 w-20 text-left">
              {formatPercent(ratio)} ({formatNumber(ok)}/{formatNumber(total)})
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
