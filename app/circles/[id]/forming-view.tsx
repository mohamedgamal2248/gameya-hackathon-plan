"use client";
import { useState } from "react";
import { Alert, Button, Card, ExternalButton } from "@/components/ui";
import { backend } from "@/lib/backend";
import { memberName } from "@/lib/circle-data";
import { arabicError } from "@/lib/errors";
import { formatNumber, shortHex } from "@/lib/format";
import { inviteMessage, whatsappLink } from "@/lib/whatsapp";
import { useCircle } from "./circle-shell";

export function FormingView() {
  const { circle, members, isOrganizer, reload } = useCircle();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inviteLink = typeof window === "undefined" ? "" : `${window.location.origin}/join/${circle.invite_code}`;
  const missing = circle.member_count - members.length;

  async function runDraw() {
    if (!window.confirm("القرعة مرة واحدة بس ومينفعش تتعاد. نبدأ؟")) return;
    setBusy(true);
    setError("");
    const { error } = await backend().rpc("run_draw", { p_circle_id: circle.id });
    setBusy(false);
    if (error) return setError(arabicError(error));
    await reload();
  }

  return (
    <div className="space-y-5">
      <Card>
        <h2 className="text-lg font-bold text-brand-900">ادعي الأعضاء</h2>
        <p className="mt-1 text-ink/60">ابعت الرابط ده لكل عضو. أول ما يدخل منه ويعمل حساب، هيبقى عضو في الجمعية.</p>
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <code className="ltr-code flex-1 rounded-xl bg-sand border border-ink/10 px-4 py-3 text-sm">{inviteLink}</code>
          <Button
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(inviteLink);
              setCopied(true);
            }}
          >
            {copied ? "اتنسخ ✓" : "انسخ الرابط"}
          </Button>
        </div>
        <ExternalButton
          variant="whatsapp"
          className="mt-3 w-full"
          href={whatsappLink(
            inviteMessage({ circleName: circle.name, amount: circle.monthly_amount, memberCount: circle.member_count, link: inviteLink }),
          )}
        >
          ابعت الدعوة على واتساب
        </ExternalButton>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-brand-900">الأعضاء</h2>
          <span className="font-semibold text-brand-700">
            {formatNumber(members.length)} من {formatNumber(circle.member_count)}
          </span>
        </div>
        <div className="mt-3 h-2 rounded-full bg-brand-50 overflow-hidden">
          <div className="h-full bg-brand-500 transition-all" style={{ width: `${(members.length / circle.member_count) * 100}%` }} />
        </div>
        <ul className="mt-4 divide-y divide-ink/5">
          {members.map((m) => (
            <li key={m.id} className="py-2.5 flex items-center justify-between">
              <span>{memberName(m)}</span>
              {m.role === "organizer" && <span className="text-sm text-brand-700">المنظّم</span>}
            </li>
          ))}
          {Array.from({ length: missing }, (_, i) => (
            <li key={`empty-${i}`} className="py-2.5 text-ink/35">
              مستنيين عضو…
            </li>
          ))}
        </ul>
      </Card>

      <Card className="border-gold-400/40">
        <h2 className="text-lg font-bold text-brand-900">🔒 بصمة القرعة اتعلنت</h2>
        <p className="mt-1 text-ink/70">
          السيرفر قفل رقم سري من دلوقتي، ودي بصمته. وقت القرعة الرقم هيتكشف، وأي حد يقدر يتأكد إنه هو نفس الرقم ومحدش غيّره.
        </p>
        <p className="mt-3 ltr-code text-sm rounded-lg bg-sand px-3 py-2" title={circle.draw_commitment}>
          {shortHex(circle.draw_commitment, 16)}
        </p>
      </Card>

      {isOrganizer ? (
        <Card>
          <h2 className="text-lg font-bold text-brand-900">القرعة</h2>
          {missing > 0 ? (
            <p className="mt-1 text-ink/60">زرار القرعة هيشتغل أول ما الـ {formatNumber(missing)} أعضاء الباقيين ينضموا.</p>
          ) : (
            <p className="mt-1 text-ink/60">كل الأعضاء انضموا. القرعة هتحدد ترتيب القبض وهتتقفل بعدها.</p>
          )}
          <Button className="mt-4 w-full text-lg" variant="gold" disabled={missing > 0 || busy} onClick={runDraw}>
            {busy ? "بنعمل القرعة…" : "🎲 اعمل القرعة"}
          </Button>
          {error && (
            <div className="mt-3">
              <Alert>{error}</Alert>
            </div>
          )}
        </Card>
      ) : (
        <Alert tone="info">المنظّم هيعمل القرعة أول ما كل الأعضاء ينضموا.</Alert>
      )}
    </div>
  );
}
