import { Suspense } from "react";
import { BorrowShell } from "@/components/BorrowShell";

export default function BorrowPage() {
  return (
    <Suspense fallback={null}>
      <BorrowShell />
    </Suspense>
  );
}
