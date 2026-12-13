"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { RequireAuth } from "@/components/auth";
import { Alert, Button, Card, Field, Input, PageTitle } from "@/components/ui";
import { backend } from "@/lib/backend";
import { newJoinNonceHex, rememberNonce } from "@/lib/circle-data";
import { arabicError } from "@/lib/errors";
import { formatMoney, todayInCairo } from "@/lib/format";

const toLatin = (v: unknown) => String(v ?? "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[,،\s]/g, "");

const schema = z.object({
  name: z.string().trim().min(2, "اسم الجمعية قصير").max(80, "اسم الجمعية طويل"),
  monthly_amount: z.preprocess(toLatin, z.coerce.number({ error: "اكتب القسط بالأرقام" }).positive("القسط لازم يكون أكبر من صفر").max(1_000_000, "القسط كبير أوي")),
  member_count: z.preprocess(toLatin, z.coerce.number().int("عدد الأعضاء رقم صحيح").min(2, "أقل عدد ٢").max(30, "أكبر عدد ٣٠")),
  start_date: z.iso.date("اختار تاريخ البداية"),
});

function NewCircleForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState({ amount: 1000, count: 6 });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = schema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError("");
    const nonce = newJoinNonceHex();
    const { data, error } = await backend().rpc("create_circle", {
      p_name: parsed.data.name,
      p_monthly_amount: parsed.data.monthly_amount,
      p_member_count: parsed.data.member_count,
      p_start_date: parsed.data.start_date,
      p_join_nonce: nonce,
    });
    if (error) {
      setBusy(false);
      return setError(arabicError(error));
    }
    rememberNonce(data as string, nonce);
    router.push(`/circles/${data}`);
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <Field label="اسم الجمعية" hint="مثلاً: جمعية العيلة، أو جمعية الشغل.">
          <Input name="name" required maxLength={80} />
        </Field>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="القسط الشهري (جنيه)">
            <Input
              name="monthly_amount"
              inputMode="decimal"
              defaultValue="1000"
              dir="ltr"
              onChange={(e) => setPreview((p) => ({ ...p, amount: Number(toLatin(e.target.value)) || 0 }))}
            />
          </Field>
          <Field label="عدد الأعضاء (وانت منهم)">
            <Input
              name="member_count"
              type="number"
              min={2}
              max={30}
              defaultValue="6"
              dir="ltr"
              onChange={(e) => setPreview((p) => ({ ...p, count: Number(e.target.value) || 0 }))}
            />
          </Field>
        </div>
        <Field label="أول شهر قبض" hint="كل شهر بعده هيبقى في نفس اليوم.">
          <Input name="start_date" type="date" defaultValue={todayInCairo()} dir="ltr" />
        </Field>
        <Alert tone="info">
          كل شهر واحد هيقبض <strong>{formatMoney(preview.amount * preview.count)}</strong>، والجمعية هتخلص بعد{" "}
          <strong>{preview.count.toLocaleString("ar-EG")}</strong> شهور.
        </Alert>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "بنجهز الجمعية…" : "اعمل الجمعية"}
        </Button>
      </form>
    </Card>
  );
}

export default function NewCirclePage() {
  return (
    <RequireAuth>
      {() => (
        <div className="max-w-lg mx-auto">
          <PageTitle title="جمعية جديدة" subtitle="هتاخد رابط دعوة تبعته للأعضاء على واتساب." />
          <NewCircleForm />
        </div>
      )}
    </RequireAuth>
  );
}
