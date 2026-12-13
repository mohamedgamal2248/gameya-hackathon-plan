"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth";
import { Alert, Button, Card, LinkButton, PageTitle, Spinner } from "@/components/ui";
import { backend } from "@/lib/backend";
import { newJoinNonceHex, rememberNonce } from "@/lib/circle-data";
import { arabicError } from "@/lib/errors";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";

type Preview = {
  circle_id: string;
  name: string;
  monthly_amount: number;
  member_count: number;
  joined_count: number;
  organizer_name: string;
  status: string;
  start_date: string;
  already_member: boolean;
};

export function JoinView() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const { state } = useAuth();
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.status === "needs-profile") router.replace(`/onboarding?next=${encodeURIComponent(`/join/${inviteCode}`)}`);
  }, [state.status, inviteCode, router]);

  useEffect(() => {
    if (state.status === "loading") return;
    (async () => {
      const { data, error } = await backend().rpc("circle_invite_preview", { p_invite_code: inviteCode });
      if (error) return setError(arabicError(error));
      setPreview(((data as Preview[]) ?? [])[0] ?? null);
    })();
  }, [inviteCode, state.status]);

  async function join() {
    setBusy(true);
    setError("");
    const nonce = newJoinNonceHex();
    const { data, error } = await backend().rpc("join_circle", { p_invite_code: inviteCode, p_join_nonce: nonce });
    if (error) {
      setBusy(false);
      return setError(arabicError(error));
    }
    rememberNonce(data as string, nonce);
    router.push(`/circles/${data}`);
  }

  if (error && !preview) return <Alert>{error}</Alert>;
  if (preview === undefined) return <Spinner />;
  if (preview === null) return <Alert>رابط الدعوة ده مش موجود. اتأكد من الرابط مع المنظّم.</Alert>;

  const full = preview.joined_count >= preview.member_count;
  const next = encodeURIComponent(`/join/${inviteCode}`);

  return (
    <div className="max-w-lg mx-auto">
      <PageTitle title={`دعوة لجمعية "${preview.name}"`} subtitle={`من ${preview.organizer_name}`} />
      <Card className="space-y-5">
        <dl className="grid grid-cols-2 gap-4 text-center">
          <Stat label="القسط الشهري" value={formatMoney(preview.monthly_amount)} />
          <Stat label="هتقبض مرة واحدة" value={formatMoney(preview.monthly_amount * preview.member_count)} />
          <Stat label="الأعضاء" value={`${formatNumber(preview.joined_count)} من ${formatNumber(preview.member_count)}`} />
          <Stat label="أول شهر" value={formatDate(preview.start_date)} />
        </dl>
        <p className="text-ink/70">
          ترتيب القبض هيتحدد بقرعة عادلة بعد ما كل الأعضاء ينضموا. موبايلك هيساهم برقم عشوائي في القرعة، وتقدر تتحقق منها بنفسك.
        </p>

        {preview.already_member ? (
          <LinkButton href={`/circles/${preview.circle_id}`} className="w-full">
            انت عضو خلاص، افتح الجمعية
          </LinkButton>
        ) : preview.status !== "forming" || full ? (
          <Alert tone="info">الجمعية دي اكتملت ومبقتش بتقبل أعضاء جداد.</Alert>
        ) : state.status === "ready" ? (
          <Button onClick={join} disabled={busy} className="w-full" variant="gold">
            {busy ? "لحظة…" : "انضم للجمعية"}
          </Button>
        ) : state.status === "needs-profile" ? (
          <LinkButton href={`/onboarding?next=${next}`} className="w-full">
            كمّل بياناتك عشان تنضم
          </LinkButton>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            <LinkButton href={`/sign-up?next=${next}`} variant="gold">
              اعمل حساب وانضم
            </LinkButton>
            <LinkButton href={`/sign-in?next=${next}`} variant="secondary">
              عندي حساب
            </LinkButton>
          </div>
        )}
        {error && <Alert>{error}</Alert>}
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-brand-50 p-3">
      <dt className="text-sm text-ink/60">{label}</dt>
      <dd className="mt-1 font-bold text-brand-900">{value}</dd>
    </div>
  );
}
