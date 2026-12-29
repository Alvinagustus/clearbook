import { cn } from "@/lib/utils";

interface ClearBookMarkProps {
  className?: string;
}

/**
 * Geometric clearinghouse ledger mark rendered in currentColor.
 */
export function ClearBookMark({ className }: ClearBookMarkProps) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <rect
        x="2.5"
        y="3.5"
        width="19"
        height="17"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <line
        x1="9"
        y1="3.5"
        x2="9"
        y2="20.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <line
        x1="12.5"
        y1="8.5"
        x2="18"
        y2="8.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <line
        x1="12.5"
        y1="12"
        x2="18"
        y2="12"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <line
        x1="12.5"
        y1="15.5"
        x2="16"
        y2="15.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
