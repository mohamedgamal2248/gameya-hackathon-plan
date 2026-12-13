"use client";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth";
import { ProfileForm } from "@/components/profile-form";
import { Card, PageTitle, Spinner } from "@/components/ui";
import { safeNext } from "@/lib/navigation";

export function Onboarding() {
  const next = safeNext(useSearchParams().get("next"));
  const { state, refresh } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "ready") router.replace(next);
    if (state.status === "signed-out") router.replace(`/sign-in?next=${encodeURIComponent(next)}`);
  }, [state.status, next, router]);

  if (state.status !== "needs-profile") return <Spinner />;
  return (
    <div className="max-w-md mx-auto">
      <PageTitle title="أهلاً بيك في جمعيتي 👋" subtitle="خطوة أخيرة: عرّفنا بنفسك." />
      <Card>
        <ProfileForm mode="create" initial={{ display_name: state.name }} onSaved={refresh} />
      </Card>
    </div>
  );
}
