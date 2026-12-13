"use client";
import { useEffect, useState } from "react";
import { Alert, Button, Card, Spinner } from "@/components/ui";
import { recallNonce, memberName } from "@/lib/circle-data";
import { verifyDraw, type VerifyReport } from "@/lib/draw/draw";
import { formatDateTime, formatNumber, shortHex } from "@/lib/format";
import { useCircle } from "../circle-shell";

function Check({ ok, title, detail }: { ok: boolean | null; title: string; detail: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-3">
      <span className="text-2xl leading-none" aria-hidden>
        {ok === null ? "⏳" : ok ? "✅" : "❌"}
      </span>
      <div>
        <p className="font-semibold">{title}</p>
        <div className="text-sm text-ink/70 mt-0.5">{detail}</div>
      </div>
    </li>
  );
}

export default function VerifyDrawPage() {
  const { circle, members, me } = useCircle();
  const [report, setReport] = useState<VerifyReport | null>(null);
  const [runs, setRuns] = useState(0);
  const [myNonce, setMyNonce] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is browser-only
    setMyNonce(recallNonce(circle.id));
  }, [circle.id]);

  useEffect(() => {
    if (circle.status === "forming" || !circle.draw_server_seed) return;
    let cancelled = false;
    (async () => {
      const recorded = [...members].sort((a, b) => (a.payout_order ?? 0) - (b.payout_order ?? 0)).map((m) => m.id);
      const r = await verifyDraw({
        circleId: circle.id,
        commitment: circle.draw_commitment,
        serverSeed: circle.draw_server_seed!,
        members: members.map((m) => ({ membershipId: m.id, joinNonce: m.join_nonce })),
        recordedOrder: recorded,
        recordedFinalSeed: circle.draw_final_seed ?? undefined,
      });
      if (!cancelled) setReport(r);
    })();
    return () => {
      cancelled = true;
    };
  }, [circle, members, runs]);

  if (circle.status === "forming") {
    return (
      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-brand-900">القرعة لسه متعملتش</h2>
        <p className="text-ink/70">دي بصمة الرقم السري اللي السيرفر قفله من أول يوم. احفظها أو صوّرها لو حابب تقارنها بعد القرعة:</p>
        <p className="ltr-code text-sm rounded-lg bg-sand px-3 py-2">{circle.draw_commitment}</p>
        {myNonce && (
          <p className="text-ink/70">
            ومساهمتك انت في القرعة: <span className="ltr-code text-sm">{myNonce}</span>
          </p>
        )}
      </Card>
    );
  }
  if (!report) return <Spinner label="بنعيد حساب القرعة في متصفحك…" />;

  const mine = members.find((m) => m.id === me.id)!;
  const nonceOk = myNonce === null ? null : myNonce === mine.join_nonce;
  const allOk = report.commitmentMatches && report.finalSeedMatches !== false && report.orderMatches;
  const byId = new Map(members.map((m) => [m.id, m]));

  return (
    <div className="space-y-5">
      <Alert tone={allOk ? "success" : "error"}>
        {allOk
          ? "✅ القرعة سليمة. متصفحك لسه حاسبها من الأول وطلع نفس الترتيب بالظبط."
          : "❌ الحساب مطلعش زي المتسجل. فيه حاجة غلط، كلّم المنظّم."}
      </Alert>

      <Card>
        <h2 className="text-lg font-bold text-brand-900">اللي اتحققنا منه</h2>
        <ul className="divide-y divide-ink/5">
          <Check
            ok={report.commitmentMatches}
            title="الرقم السري هو نفسه اللي اتقفل من أول يوم"
            detail={<>بصمة الرقم اللي اتكشف بتساوي البصمة اللي اتعلنت يوم {formatDateTime(circle.created_at)}.</>}
          />
          <Check
            ok={nonceOk}
            title="مساهمتك داخلة في القرعة"
            detail={
              myNonce === null
                ? "مساهمتك اتسجلت من جهاز تاني، فمش قادرين نقارنها هنا. قارنها بالرقم اللي في السجل."
                : "الرقم العشوائي اللي موبايلك ولّده وانت بتنضم هو نفسه اللي دخل في الحساب."
            }
          />
          <Check ok={report.finalSeedMatches} title="الـ seed النهائي متحسب صح" detail="من الرقم السري ومساهمات كل الأعضاء مع بعض." />
          <Check ok={report.orderMatches} title="ترتيب القبض مطابق" detail="الترتيب المتسجل هو نفسه اللي طلع من الحساب." />
        </ul>
        <Button variant="secondary" className="mt-3" onClick={() => setRuns((n) => n + 1)}>
          🔁 احسبها تاني
        </Button>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-brand-900">الحساب بالتفصيل</h2>
        <dl className="mt-3 space-y-3 text-sm">
          <div>
            <dt className="text-ink/60">بصمة الرقم السري (commitment)</dt>
            <dd className="ltr-code">{circle.draw_commitment}</dd>
          </div>
          <div>
            <dt className="text-ink/60">الرقم السري بعد ما اتكشف (server seed)</dt>
            <dd className="ltr-code">{circle.draw_server_seed}</dd>
          </div>
          <div>
            <dt className="text-ink/60">الـ seed النهائي</dt>
            <dd className="ltr-code">{report.computed.finalSeed}</dd>
          </div>
        </dl>
        <h3 className="mt-5 font-semibold">ترتيب كل عضو</h3>
        <p className="text-sm text-ink/60">كل عضو ليه رقم = sha256(الـ seed النهائي + رقم العضوية)، والترتيب من الأصغر للأكبر.</p>
        <ol className="mt-3 space-y-2">
          {report.computed.order.map((o) => (
            <li key={o.membershipId} className="flex items-center gap-3 rounded-lg bg-sand px-3 py-2">
              <span className="font-bold text-brand-800 w-6">{formatNumber(o.payoutOrder)}</span>
              <span className="flex-1">{memberName(byId.get(o.membershipId))}</span>
              <span className="ltr-code text-xs text-ink/50" title={o.key}>
                {shortHex(o.key, 6)}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-ink/60">
          عايز تتأكد بعيد عن التطبيق؟ الكود مفتوح في <span className="ltr-code">lib/draw/draw.ts</span>، وتقدر تعيد الحساب بأي أداة sha256.
        </p>
      </Card>
    </div>
  );
}
