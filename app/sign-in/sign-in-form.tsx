"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { backend } from "@/lib/backend";
import { arabicError } from "@/lib/errors";
import { safeNext } from "@/lib/navigation";
import { useAuth } from "@/components/auth";
import { Alert, Button, Card, Field, Input, PageTitle } from "@/components/ui";

export function SignInForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const router = useRouter();
  const { state, refresh } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.status === "ready" || state.status === "needs-profile") router.replace(next);
  }, [state.status, next, router]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const email = String(form.get("email")).trim();
    const { error } = await backend().auth.signIn.email({ email, password: String(form.get("password")) });
    if (error) {
      if (error.code === "EMAIL_NOT_VERIFIED") {
        await backend().auth.resendVerificationEmail({
          email,
          callbackURL: `${window.location.origin}/sign-in?verified=1&next=${encodeURIComponent(next)}`,
        });
      }
      setError(arabicError(error));
      setBusy(false);
      return;
    }
    await refresh();
  }

  return (
    <div className="max-w-md mx-auto">
      <PageTitle title="أهلاً بيك تاني" subtitle="ادخل عشان تتابع جمعياتك." />
      <Card>
        {params.get("verified") && (
          <div className="mb-4">
            <Alert tone="success">إيميلك اتأكد. ادخل دلوقتي.</Alert>
          </div>
        )}
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="الإيميل">
            <Input name="email" type="email" required autoComplete="email" dir="ltr" />
          </Field>
          <Field label="كلمة السر">
            <Input name="password" type="password" required autoComplete="current-password" dir="ltr" />
          </Field>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "لحظة…" : "دخول"}
          </Button>
        </form>
        <p className="mt-5 text-center text-ink/70">
          معندكش حساب؟{" "}
          <Link className="font-semibold text-brand-700 underline" href={`/sign-up?next=${encodeURIComponent(next)}`}>
            اعمل حساب جديد
          </Link>
        </p>
      </Card>
    </div>
  );
}
