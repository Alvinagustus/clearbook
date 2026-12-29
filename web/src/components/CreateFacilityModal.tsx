"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, X } from "lucide-react";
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
  const [name, setName] = useState("Meridian 90D Working Capital Note");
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
      setError("Enter a facility name.");
      return;
    }
    if (!Number.isFinite(target) || target <= 0 || target > 25_000_000) {
      setError("Target principal must be between $1 and $25,000,000.");
      return;
    }
    if (!Number.isFinite(maxRateBps) || maxRateBps <= 0 || maxRateBps > 2000) {
      setError("Max APR ceiling must be between 0.01% and 20.00%.");
      return;
    }
    if (!Number.isInteger(tenor) || tenor < 1 || tenor > 365) {
      setError("Tenor must be between 1 and 365 days.");
      return;
    }
    if (
      closeHours.trim() === "" ||
      !Number.isFinite(closeH) ||
      !Number.isInteger(closeH) ||
      closeH < 1 ||
      closeH > 720
    ) {
      setError("Close window must be a whole number between 1 and 720 hours.");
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
      parsedRates.some((r, i) => !Number.isFinite(r) || r <= 0 || r > 2000 || (i > 0 && r <= parsedRates[i - 1]))
    ) {
      setError("Provide 5 strictly ascending APR tiers (max 20.00%).");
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
      aria-labelledby="create-facility-title"
    >
      <div className="surface-popover p-6 text-ink-primary">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
              Issuer origination
            </p>
            <h2
              id="create-facility-title"
              className="mt-1 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
            >
              Create confidential facility
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="press-btn hover-surface inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover-ink"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="cf-name"
              className="block text-sm font-medium text-ink-primary"
            >
              Facility name (public)
            </label>
            <input
              id="cf-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-border-control bg-bg-surface px-3.5 py-2 text-sm text-ink-primary"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cf-target"
                className="block text-sm font-medium text-ink-primary"
              >
                Target principal USD (encrypted)
              </label>
              <input
                id="cf-target"
                type="text"
                inputMode="decimal"
                value={targetUsd}
                onChange={(e) => setTargetUsd(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border-control bg-bg-surface px-3.5 py-2 font-mono text-sm num-tabular text-ink-primary"
              />
            </div>
            <div>
              <label
                htmlFor="cf-max-apr"
                className="block text-sm font-medium text-ink-primary"
              >
                Max APR ceiling % (encrypted)
              </label>
              <input
                id="cf-max-apr"
                type="text"
                inputMode="decimal"
                value={maxAprPercent}
                onChange={(e) => setMaxAprPercent(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border-control bg-bg-surface px-3.5 py-2 font-mono text-sm num-tabular text-ink-primary"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="cf-tiers"
              className="block text-sm font-medium text-ink-primary"
            >
              5 public yield tranches (%, comma-separated)
            </label>
            <input
              id="cf-tiers"
              type="text"
              value={ratesText}
              onChange={(e) => setRatesText(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-border-control bg-bg-surface px-3.5 py-2 font-mono text-sm num-tabular text-ink-primary"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="cf-tenor"
                className="block text-xs font-medium text-ink-primary"
              >
                Tenor (days)
              </label>
              <input
                id="cf-tenor"
                type="number"
                min={1}
                max={365}
                value={tenorDays}
                onChange={(e) => setTenorDays(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border-control bg-bg-surface px-3 py-2 font-mono text-sm num-tabular text-ink-primary"
              />
            </div>
            <div>
              <label
                htmlFor="cf-close"
                className="block text-xs font-medium text-ink-primary"
              >
                Close (hours)
              </label>
              <input
                id="cf-close"
                type="number"
                min={1}
                max={720}
                value={closeHours}
                onChange={(e) => setCloseHours(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border-control bg-bg-surface px-3 py-2 font-mono text-sm num-tabular text-ink-primary"
              />
            </div>
            <div>
              <label
                htmlFor="cf-grace"
                className="block text-xs font-medium text-ink-primary"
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
                className="mt-1 w-full rounded-lg border border-border-control bg-bg-surface px-3 py-2 font-mono text-sm num-tabular text-ink-primary"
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
              className="press-btn hover-surface inline-flex min-h-[40px] items-center rounded-lg border border-border-control bg-bg-surface px-4 text-sm font-medium text-ink-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={txPending}
              className="press-btn hover-accent inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Lock className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{txPending ? "Encrypting..." : "Create facility"}</span>
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
