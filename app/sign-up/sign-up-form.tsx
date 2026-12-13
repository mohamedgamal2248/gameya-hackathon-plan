"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { backend } from "@/lib/backend";
import { arabicError } from "@/lib/errors";
import { safeNext } from "@/lib/navigation";
import { Alert, Button, Card, Field, Input, PageTitle } from "@/components/ui";

const schema = z.object({
  name: z.string().trim().min(1, "اكتب اسمك").max(60, "الاسم طويل أوي"),
  email: z.email("الإيميل مش مظبوط"),
  password: z.string().min(8, "كلمة السر لازم تكون ٨ حروف على الأقل"),
});

export function SignUpForm() {
  const next = safeNext(useSearchParams().get("next"));
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = schema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError("");
    const { email, password, name } = parsed.data;
    const { error } = await backend().auth.signUp.email({
      email,
      password,
      name,
      // The verification link lands on sign-in ("your email is confirmed"), which then continues to `next`.
      callbackURL: `${window.location.origin}/sign-in?verified=1&next=${encodeURIComponent(next)}`,
    });
    setBusy(false);
    if (error) return setError(arabicError(error));
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div className="max-w-md mx-auto">
        <PageTitle title="فاضل خطوة واحدة 📬" />
        <Card className="space-y-3">
          <p>
            بعتنا رابط تأكيد على <strong dir="ltr">{sentTo}</strong>. افتح الإيميل واضغط على الرابط، وهترجع هنا على طول.
          </p>
          <p className="text-ink/60 text-sm">مش لاقيه؟ بص في الـ Spam، أو جرب تدخل وهنبعتهولك تاني.</p>
          <Link className="font-semibold text-brand-700 underline" href={`/sign-in?next=${encodeURIComponent(next)}`}>
            روح لصفحة الدخول
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto">
      <PageTitle title="اعمل حسابك" subtitle="في أقل من دقيقة، وببلاش." />
      <Card>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field label="اسمك" hint="ده الاسم اللي هيظهر لباقي الأعضاء.">
            <Input name="name" required autoComplete="name" />
          </Field>
          <Field label="الإيميل">
            <Input name="email" type="email" required autoComplete="email" dir="ltr" />
          </Field>
          <Field label="كلمة السر" hint="٨ حروف على الأقل.">
            <Input name="password" type="password" required autoComplete="new-password" dir="ltr" />
          </Field>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "لحظة…" : "اعمل الحساب"}
          </Button>
        </form>
        <p className="mt-5 text-center text-ink/70">
          عندك حساب؟{" "}
          <Link className="font-semibold text-brand-700 underline" href={`/sign-in?next=${encodeURIComponent(next)}`}>
            ادخل
          </Link>
        </p>
      </Card>
    </div>
  );
}
