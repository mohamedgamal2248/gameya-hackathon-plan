"use client";
import { useState } from "react";
import { z } from "zod";
import { backend } from "@/lib/backend";
import { arabicError } from "@/lib/errors";
import { Alert, Button, Field, Input } from "./ui";

const schema = z.object({
  display_name: z.string().trim().min(1, "اكتب اسمك").max(60, "الاسم طويل أوي"),
  phone: z
    .string()
    .trim()
    .transform((v) => normalizePhone(v))
    .refine((v) => v === null || /^[0-9]{8,15}$/.test(v), "رقم الموبايل مش مظبوط"),
});

/** Accepts 01xxxxxxxxx (Egypt) or an international number; stores digits only, with country code. */
export function normalizePhone(raw: string): string | null {
  const latin = raw.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const digits = latin.replace(/\D/g, "");
  if (!digits) return null;
  if (/^01[0125][0-9]{8}$/.test(digits)) return `2${digits}`;
  if (digits.startsWith("00")) return digits.slice(2);
  return digits;
}

export function ProfileForm({
  mode,
  initial,
  onSaved,
}: {
  mode: "create" | "update";
  initial: { display_name?: string; phone?: string | null };
  onSaved: () => void | Promise<void>;
}) {
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = schema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError("");
    setSaved(false);
    const { data: session } = await backend().auth.getSession();
    const userId = session.session?.user.id;
    const query =
      mode === "create"
        ? backend().from("profiles").insert(parsed.data)
        : backend().from("profiles").update(parsed.data).eq("id", userId!);
    const { error } = await query;
    setBusy(false);
    if (error) return setError(arabicError(error));
    setSaved(true);
    await onSaved();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="اسمك" hint="ده اللي هيظهر لباقي أعضاء الجمعية.">
        <Input name="display_name" defaultValue={initial.display_name ?? ""} required />
      </Field>
      <Field label="رقم الموبايل (اختياري)" hint="عشان المنظّم يقدر يبعتلك تذكير على واتساب. هيظهر لأعضاء جمعياتك بس.">
        <Input name="phone" defaultValue={initial.phone ? `+${initial.phone}` : ""} inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" />
      </Field>
      {error && <Alert>{error}</Alert>}
      {saved && mode === "update" && <Alert tone="success">اتحفظ.</Alert>}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "لحظة…" : mode === "create" ? "يلا بينا" : "احفظ"}
      </Button>
    </form>
  );
}
