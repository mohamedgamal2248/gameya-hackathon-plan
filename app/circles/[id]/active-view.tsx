"use client";
import { useMemo, useRef, useState } from "react";
import { Alert, Badge, Button, Card, ExternalButton } from "@/components/ui";
import { backend } from "@/lib/backend";
import { currentCycleNumber, memberName, type Member, type Payment } from "@/lib/circle-data";
import { arabicError } from "@/lib/errors";
import { formatDate, formatMoney, formatMonth, formatNumber, formatPercent } from "@/lib/format";
import { compressReceipt } from "@/lib/receipt";
import { reminderMessage, whatsappLink } from "@/lib/whatsapp";
import { useCircle } from "./circle-shell";

const statusText = { pending: "لسه", claimed: "قال إنه دفع", confirmed: "اتأكد ✓" } as const;

export function ActiveView() {
  const { circle, members, cycles, payments, me, isOrganizer } = useCircle();
  const [cycleNumber, setCycleNumber] = useState(() => currentCycleNumber(cycles));
  const cycle = cycles.find((c) => c.cycle_number === cycleNumber)!;
  const recipient = members.find((m) => m.id === cycle.recipient_membership_id);
  const cyclePayments = payments.filter((p) => p.cycle_id === cycle.id);
  const confirmed = cyclePayments.filter((p) => p.status === "confirmed").length;
  const myPayment = cyclePayments.find((p) => p.membership_id === me.id)!;
  const late = cyclePayments.filter((p) => p.status === "pending");
  const isCurrent = cycleNumber === currentCycleNumber(cycles);
  const appLink = typeof window === "undefined" ? "" : `${window.location.origin}/circles/${circle.id}`;
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" disabled={cycleNumber <= 1} onClick={() => setCycleNumber((n) => n - 1)} className="whitespace-nowrap !px-3" aria-label="الشهر اللي فات">
          → السابق
        </Button>
        <div className="text-center">
          <div className="font-bold text-lg">
            شهر {formatNumber(cycleNumber)} من {formatNumber(cycles.length)}
          </div>
          <div className="text-ink/60 text-sm">
            {formatMonth(cycle.due_date)} {isCurrent && "· الشهر الحالي"}
          </div>
        </div>
        <Button variant="ghost" disabled={cycleNumber >= cycles.length} onClick={() => setCycleNumber((n) => n + 1)} className="whitespace-nowrap !px-3" aria-label="الشهر الجاي">
          التالي ←
        </Button>
      </div>

      <Card className="bg-brand-800 text-white border-0">
        <p className="text-white/70">بيقبض الشهر ده</p>
        <p className="text-3xl font-bold mt-1">
          {memberName(recipient)} {recipient?.id === me.id && "(انت 🎉)"}
        </p>
        <p className="mt-2 text-gold-400 text-xl font-semibold">{formatMoney(circle.monthly_amount * circle.member_count)}</p>
        <p className="mt-1 text-white/70 text-sm">المعاد: {formatDate(cycle.due_date)}</p>
      </Card>

      <Card>
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-brand-900">نسبة التحصيل</h2>
          <span className="text-2xl font-bold text-brand-700">{formatPercent(confirmed / cyclePayments.length)}</span>
        </div>
        <div className="mt-3 h-3 rounded-full bg-brand-50 overflow-hidden">
          <div className="h-full bg-brand-500 transition-all" style={{ width: `${(confirmed / cyclePayments.length) * 100}%` }} />
        </div>
        <p className="mt-2 text-ink/60 text-sm">
          اتأكد {formatNumber(confirmed)} من {formatNumber(cyclePayments.length)} · اتجمع {formatMoney(confirmed * circle.monthly_amount)}
        </p>
      </Card>

      <MyPayment payment={myPayment} />

      <Card>
        <h2 className="text-lg font-bold text-brand-900 mb-2">مين دفع ومين لسه</h2>
        <ul className="divide-y divide-ink/5">
          {cyclePayments
            .map((p) => ({ p, m: byId.get(p.membership_id)! }))
            .sort((a, b) => (a.m.payout_order ?? 0) - (b.m.payout_order ?? 0))
            .map(({ p, m }) => (
              <PaymentRow
                key={p.id}
                payment={p}
                member={m}
                isMe={m.id === me.id}
                canManage={isOrganizer}
                reminder={reminderMessage({
                  name: memberName(m),
                  circleName: circle.name,
                  amount: circle.monthly_amount,
                  dueDate: cycle.due_date,
                  link: appLink,
                })}
              />
            ))}
        </ul>
      </Card>

      {isOrganizer && late.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold text-brand-900">تذكير للجروب</h2>
          <p className="mt-1 text-ink/60">رسالة واحدة فيها كل اللي لسه مدفعوش، تبعتها على جروب الجمعية.</p>
          <ExternalButton
            variant="whatsapp"
            className="mt-3 w-full"
            href={whatsappLink(
              [
                `تذكير بقسط جمعية "${circle.name}" لشهر ${formatMonth(cycle.due_date)} (${formatMoney(circle.monthly_amount)}):`,
                ...late.map((p) => `• ${memberName(byId.get(p.membership_id))}`),
                `سجّلوا الدفع وارفعوا الإيصال من هنا: ${appLink}`,
              ].join("\n"),
            )}
          >
            ابعت تذكير لـ {formatNumber(late.length)} على واتساب
          </ExternalButton>
        </Card>
      )}
    </div>
  );
}

function MyPayment({ payment }: { payment: Payment }) {
  const { circle, reload } = useCircle();
  const file = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function claim() {
    setBusy(true);
    setError("");
    try {
      let receiptKey: string | undefined;
      const picked = file.current?.files?.[0];
      if (picked) {
        const { contentType, base64 } = await compressReceipt(picked);
        const { data, error } = await backend()
          .from("receipts")
          .insert({ circle_id: circle.id, payment_id: payment.id, content_type: contentType, data_base64: base64 })
          .select("id")
          .single();
        if (error) throw error;
        receiptKey = `db:${(data as { id: string }).id}`;
      }
      const { error } = await backend()
        .from("payments")
        .update({ status: "claimed", ...(receiptKey ? { receipt_key: receiptKey } : {}) })
        .eq("id", payment.id);
      if (error) throw error;
      await reload();
    } catch (e) {
      const err = e as { code?: string; message?: string };
      setError(err.message === "image_too_large" || err.message === "not_an_image" ? "الصورة دي مش نافعة. جرب صورة تانية." : arabicError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className={payment.status === "confirmed" ? "border-brand-200 bg-brand-50" : "border-gold-400/40"}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-brand-900">قسطك الشهر ده</h2>
        <Badge tone={payment.status}>{statusText[payment.status]}</Badge>
      </div>
      {payment.status === "pending" && (
        <div className="mt-4 space-y-3">
          <label className="block rounded-xl border-2 border-dashed border-ink/15 p-4 text-center cursor-pointer hover:border-brand-500">
            <input
              ref={file}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
            />
            <span className="block font-medium">📷 {fileName || "صوّر الإيصال أو اختار صورة"}</span>
            <span className="block text-sm text-ink/50 mt-1">اختياري، بس بيسهّل على المنظّم يأكد.</span>
          </label>
          <Button className="w-full" onClick={claim} disabled={busy}>
            {busy ? "بنسجّل…" : `دفعت ${formatMoney(circle.monthly_amount)}`}
          </Button>
        </div>
      )}
      {payment.status === "claimed" && <p className="mt-2 text-ink/70">سجّلت إنك دفعت. مستنيين المنظّم يأكد.</p>}
      {payment.status === "confirmed" && <p className="mt-2 text-brand-800">المنظّم أكد إن قسطك وصل. شكراً!</p>}
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
    </Card>
  );
}

function PaymentRow({
  payment,
  member,
  isMe,
  canManage,
  reminder,
}: {
  payment: Payment;
  member: Member;
  isMe: boolean;
  canManage: boolean;
  reminder: string;
}) {
  const { reload } = useCircle();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<string | null>(null);

  async function setStatus(status: "confirmed" | "pending") {
    setBusy(true);
    setError("");
    const { error } = await backend().from("payments").update({ status }).eq("id", payment.id);
    setBusy(false);
    if (error) return setError(arabicError(error));
    await reload();
  }

  async function showReceipt() {
    const id = payment.receipt_key?.replace(/^db:/, "");
    const { data, error } = await backend().from("receipts").select("content_type, data_base64").eq("id", id!).single();
    if (error) return setError(arabicError(error));
    const r = data as { content_type: string; data_base64: string };
    setReceipt(`data:${r.content_type};base64,${r.data_base64}`);
  }

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-medium">
            {memberName(member)} {isMe && <span className="text-ink/50">(انت)</span>}
          </span>
          <Badge tone={payment.status}>{statusText[payment.status]}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          {payment.receipt_key && (
            <Button variant="ghost" className="!px-3 !py-1.5 text-sm" onClick={showReceipt}>
              شوف الإيصال
            </Button>
          )}
          {canManage && payment.status !== "confirmed" && (
            <Button className="!px-3 !py-1.5 text-sm" disabled={busy} onClick={() => setStatus("confirmed")}>
              أكّد الاستلام
            </Button>
          )}
          {canManage && payment.status === "claimed" && (
            <Button variant="danger" className="!px-3 !py-1.5 text-sm" disabled={busy} onClick={() => setStatus("pending")}>
              موصلش
            </Button>
          )}
          {canManage && payment.status === "pending" && !isMe && (
            <ExternalButton variant="secondary" className="!px-3 !py-1.5 text-sm" href={whatsappLink(reminder, member.profiles?.phone)}>
              فكّره
            </ExternalButton>
          )}
        </div>
      </div>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-black/70 grid place-items-center p-4" onClick={() => setReceipt(null)} role="dialog" aria-label="صورة الإيصال">
          {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL from the database */}
          <img src={receipt} alt={`إيصال ${memberName(member)}`} className="max-h-[85vh] max-w-full rounded-xl bg-white" />
        </div>
      )}
    </li>
  );
}
