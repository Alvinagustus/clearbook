"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { CreateFacilityInput } from "@/hooks/useClearBookActions";

interface CreateFacilityModalProps {
  open: boolean;
  txPending?: boolean;
  stepLabel?: string | null;
  onClose: () => void;
  onCreate: (input: CreateFacilityInput) => void;
}

export function CreateFacilityModal({
  open,
  txPending = false,
  stepLabel = null,
  onClose,
  onCreate,
}: CreateFacilityModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("Meridian 90-Day Working Capital Loan");
  const [targetUsd, setTargetUsd] = useState("100000");
  const [maxAprPercent, setMaxAprPercent] = useState("9.0");
  const [tenorDays, setTenorDays] = useState("90");
  const [closeHours, setCloseHours] = useState("168");
  const [graceHours, setGraceHours] = useState("24");
  const [ratesText, setRatesText] = useState("6.0, 7.5, 9.0, 10.5, 12.0");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const target = Number(targetUsd.replace(/,/g, ""));
    const maxRateBps = Math.round(Number(maxAprPercent) * 100);
    const tenor = Number(tenorDays);
    const closeH = Number(closeHours);
    const graceH = Number(graceHours);
    const parsedRates = ratesText
      .split(",")
      .map((s) => Math.round(Number(s.trim()) * 100));

    if (!name.trim()) {
      setError("Enter a loan name.");
      return;
    }
    if (!Number.isFinite(target) || target <= 0 || target > 25_000_000) {
      setError("Target loan size must be between $1 and $25,000,000.");
      return;
    }
    if (!Number.isFinite(maxRateBps) || maxRateBps <= 0 || maxRateBps > 2000) {
      setError("Maximum interest rate must be between 0.01% and 20.00%.");
      return;
    }
    if (!Number.isInteger(tenor) || tenor < 1 || tenor > 365) {
      setError("Duration must be between 1 and 365 days.");
      return;
    }
    if (
      closeHours.trim() === "" ||
      !Number.isFinite(closeH) ||
      !Number.isInteger(closeH) ||
      closeH < 1 ||
      closeH > 720
    ) {
      setError("Offer window must be a whole number between 1 and 720 hours.");
      return;
    }
    if (
      graceHours.trim() === "" ||
      !Number.isFinite(graceH) ||
      !Number.isInteger(graceH) ||
      graceH < 1 ||
      graceH > 720
    ) {
      setError("Grace period must be a whole number between 1 and 720 hours.");
      return;
    }
    if (
      parsedRates.length !== 5 ||
      parsedRates.some(
        (r, i) =>
          !Number.isFinite(r) || r <= 0 || r > 2000 || (i > 0 && r <= parsedRates[i - 1])
      )
    ) {
      setError("Provide 5 ascending interest rates up to 20.0%.");
      return;
    }

    setError(null);
    onCreate({
      name: name.trim(),
      tierRatesBps: parsedRates as unknown as readonly [
        number,
        number,
        number,
        number,
        number,
      ],
      tenorDays: tenor,
      closeHoursFromNow: closeH,
      graceHours: graceH,
      targetPrincipalUsd: target,
      maxRateBps,
    });
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      onCancel={handleClose}
      className="clearbook-dialog"
      aria-labelledby="create-loan-title"
    >
      <div className="surface-popover p-6 text-ink-primary">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
          <h2
            id="create-loan-title"
            className="font-serif text-2xl font-semibold leading-tight"
          >
            Create new loan
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="press-btn hover-surface inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover-ink"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="cf-name"
              className="block text-xs font-medium text-ink-secondary"
            >
              Loan name
            </label>
            <input
              id="cf-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 text-sm text-ink-primary outline-none focus:border-accent"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cf-target"
                className="block text-xs font-medium text-ink-secondary"
              >
                Target loan size (Private USD)
              </label>
              <input
                id="cf-target"
                type="text"
                inputMode="decimal"
                value={targetUsd}
                onChange={(e) => setTargetUsd(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 font-mono text-sm num-tabular text-ink-primary outline-none focus:border-accent"
              />
            </div>
            <div>
              <label
                htmlFor="cf-max-apr"
                className="block text-xs font-medium text-ink-secondary"
              >
                Max interest rate (Private %)
              </label>
              <input
                id="cf-max-apr"
                type="text"
                inputMode="decimal"
                value={maxAprPercent}
                onChange={(e) => setMaxAprPercent(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 font-mono text-sm num-tabular text-ink-primary outline-none focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="cf-tiers"
              className="block text-xs font-medium text-ink-secondary"
            >
              5 interest rate options (%)
            </label>
            <input
              id="cf-tiers"
              type="text"
              value={ratesText}
              onChange={(e) => setRatesText(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 font-mono text-sm num-tabular text-ink-primary outline-none focus:border-accent"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="cf-tenor"
                className="block text-xs font-medium text-ink-secondary"
              >
                Duration (days)
              </label>
              <input
                id="cf-tenor"
                type="number"
                min={1}
                max={365}
                value={tenorDays}
                onChange={(e) => setTenorDays(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 font-mono text-sm num-tabular text-ink-primary outline-none focus:border-accent"
              />
            </div>
            <div>
              <label
                htmlFor="cf-close"
                className="block text-xs font-medium text-ink-secondary"
              >
                Open (hours)
              </label>
              <input
                id="cf-close"
                type="number"
                min={1}
                max={720}
                value={closeHours}
                onChange={(e) => setCloseHours(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 font-mono text-sm num-tabular text-ink-primary outline-none focus:border-accent"
              />
            </div>
            <div>
              <label
                htmlFor="cf-grace"
                className="block text-xs font-medium text-ink-secondary"
              >
                Grace (hours)
              </label>
              <input
                id="cf-grace"
                type="number"
                min={1}
                max={720}
                value={graceHours}
                onChange={(e) => setGraceHours(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 font-mono text-sm num-tabular text-ink-primary outline-none focus:border-accent"
              />
            </div>
          </div>

          {error ? (
            <p className="text-xs font-medium text-status-danger">{error}</p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
            {stepLabel ? (
              <p className="me-auto text-xs font-medium text-ink-secondary">
                {stepLabel}
              </p>
            ) : null}
            <button
              type="button"
              onClick={handleClose}
              className="press-btn hover-surface inline-flex h-10 items-center rounded-md border border-border-strong bg-bg-surface px-4 text-sm font-medium text-ink-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={txPending}
              className="press-btn hover-accent inline-flex h-10 items-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              {txPending ? "Creating..." : "Create loan"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
