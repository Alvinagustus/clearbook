"use client";

import { cn } from "@/lib/utils";
import type { FacilityState, SolvencyStatus } from "@/types/clearbook";

/**
 * Exception-only status badge.
 * Never renders a badge for the default "OPEN" state.
 */
export function FacilityStateBadge({
  state,
  className,
}: {
  state: FacilityState;
  className?: string;
}) {
  if (state === "OPEN") {
    return null;
  }

  const label =
    state === "REPAID"
      ? "Repaid"
      : state === "CLEARED"
        ? "Matched"
        : state === "DRAWN"
          ? "Funded"
          : "Cancelled";

  const tone =
    state === "REPAID"
      ? "bg-solvency-repaid-soft text-solvency-repaid"
      : state === "CANCELLED"
        ? "bg-status-danger-soft text-status-danger"
        : "bg-bg-inset text-ink-secondary";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded px-2 py-0.5 text-xs font-semibold",
        tone,
        className
      )}
    >
      {label}
    </span>
  );
}

export function SolvencyBadge({
  solvency,
  className,
}: {
  solvency: SolvencyStatus;
  className?: string;
}) {
  if (solvency === "PENDING") {
    return null;
  }

  const isRepaid = solvency === "REPAID";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded px-2 py-0.5 text-xs font-semibold",
        isRepaid
          ? "bg-solvency-repaid-soft text-solvency-repaid"
          : "bg-solvency-default-soft text-solvency-default",
        className
      )}
    >
      {isRepaid ? "Repaid" : "Unpaid"}
    </span>
  );
}
