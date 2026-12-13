import { Suspense } from "react";
import type { Metadata } from "next";
import { Spinner } from "@/components/ui";
import { JoinView } from "./join-view";

export const metadata: Metadata = { title: "دعوة لجمعية" };

export default function JoinPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <JoinView />
    </Suspense>
  );
}
