import { Suspense } from "react";
import { DeskShell } from "@/components/DeskShell";

export default function DeskPage() {
  return (
    <Suspense fallback={null}>
      <DeskShell />
    </Suspense>
  );
}
