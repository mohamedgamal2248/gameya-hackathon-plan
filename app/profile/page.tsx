"use client";
import { RequireAuth, useAuth } from "@/components/auth";
import { ProfileForm } from "@/components/profile-form";
import { Card, PageTitle } from "@/components/ui";

export default function ProfilePage() {
  const { refresh } = useAuth();
  return (
    <RequireAuth>
      {({ profile }) => (
        <div className="max-w-md mx-auto">
          <PageTitle title="حسابي" />
          <Card>
            <ProfileForm mode="update" initial={profile} onSaved={refresh} />
          </Card>
        </div>
      )}
    </RequireAuth>
  );
}
