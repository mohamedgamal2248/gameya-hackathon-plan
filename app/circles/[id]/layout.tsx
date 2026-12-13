import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { CircleShell } from "./circle-shell";

export default function CircleLayout({ children }: LayoutProps<"/circles/[id]">) {
  return (
    <Suspense fallback={<Spinner />}>
      <CircleShell>{children}</CircleShell>
    </Suspense>
  );
}
