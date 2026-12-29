import { Suspense } from "react";
import { ProofShell } from "@/components/ProofShell";

export default function ProofPage() {
  return (
    <Suspense fallback={null}>
      <ProofShell />
    </Suspense>
  );
}
