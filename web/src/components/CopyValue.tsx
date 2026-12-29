"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn, truncateHex } from "@/lib/utils";

interface CopyValueProps {
  value: string;
  label?: string;
  head?: number;
  tail?: number;
  className?: string;
}

export function CopyValue({
  value,
  label,
  head = 6,
  tail = 4,
  className,
}: CopyValueProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      const liveRegion = document.getElementById("clearbook-live-region");
      if (liveRegion) {
        liveRegion.textContent = label ? `Copied ${label}` : "Copied value";
      }
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be blocked in restricted contexts.
    }
  };

  return (
    <span className={cn("inline-flex items-center gap-1.5 min-w-0", className)}>
      <bdi
        className="font-mono text-[0.8125rem] num-tabular text-ink-secondary truncate"
        title={value}
      >
        {truncateHex(value, head, tail)}
      </bdi>
      <button
        type="button"
        onClick={handleCopy}
        className="press-btn hover-surface inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink-muted hover-ink"
        aria-label={label ? `Copy ${label}` : `Copy ${value}`}
        title={copied ? "Copied" : "Copy full value"}
      >
        {copied ? (
          <Check
            className="h-3.5 w-3.5 text-status-ok"
            strokeWidth={2}
            aria-hidden="true"
          />
        ) : (
          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
    </span>
  );
}
