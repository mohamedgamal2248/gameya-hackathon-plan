import { Suspense } from "react";
import type { Metadata } from "next";
import { Spinner } from "@/components/ui";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "حساب جديد" };

export default function SignUpPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <SignUpForm />
    </Suspense>
  );
}
