import {
  CheckCircle2,
  CheckSquare,
  Landmark,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { FacilityState, SolvencyStatus } from "@/types/clearbook";

interface FacilityStateBadgeProps {
  state: FacilityState;
  className?: string;
}

const STATE_CONFIG: Record<
  FacilityState,
  { label: string; classes: string; Icon: typeof Lock }
> = {
  OPEN: {
    label: "Open",
    classes: "bg-status-info-soft text-status-info",
    Icon: Lock,
  },
  CLEARED: {
    label: "Cleared",
    classes: "bg-status-ok-soft text-status-ok",
    Icon: CheckSquare,
  },
  DRAWN: {
    label: "Drawn",
    classes: "bg-status-warning-soft text-status-warning",
    Icon: Landmark,
  },
  REPAID: {
    label: "Repaid",
    classes: "bg-solvency-repaid-soft text-solvency-repaid",
    Icon: CheckCircle2,
  },
  CANCELLED: {
    label: "Cancelled",
    classes: "bg-status-danger-soft text-status-danger",
    Icon: XCircle,
  },
};

export function FacilityStateBadge({
  state,
  className,
}: FacilityStateBadgeProps) {
  const { label, classes, Icon } = STATE_CONFIG[state];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-0.5 text-[0.75rem] font-semibold leading-tight whitespace-nowrap",
        classes,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

interface SolvencyBadgeProps {
  solvency: SolvencyStatus;
  className?: string;
}

export function SolvencyBadge({ solvency, className }: SolvencyBadgeProps) {
  if (solvency === "PENDING") {
    return null;
  }

  const isRepaid = solvency === "REPAID";
  const Icon = isRepaid ? ShieldCheck : ShieldAlert;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[3px] px-2.5 py-0.5 text-[0.75rem] font-semibold leading-tight whitespace-nowrap",
        isRepaid
          ? "bg-solvency-repaid-soft text-solvency-repaid"
          : "bg-solvency-default-soft text-solvency-default",
        className
      )}
      title="1-bit public solvency attestation (repaidFlag)"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>{isRepaid ? "Solvent" : "Default"}</span>
    </span>
  );
}
