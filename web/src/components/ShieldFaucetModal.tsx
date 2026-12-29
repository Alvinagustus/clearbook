"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { formatUsd } from "@/lib/utils";
import type { WalletSummary } from "@/types/clearbook";

interface ShieldFaucetModalProps {
  open: boolean;
  onClose: () => void;
  wallet: WalletSummary;
  txPending?: boolean;
  stepLabel?: string | null;
  onMintTestToken?: (amountUsd: number) => void;
  onShieldSubmit?: (amountUsd: number) => void;
  onMintAndShield?: (amountUsd: number) => void;
}

export function ShieldFaucetModal({
  open,
  onClose,
  wallet,
  txPending = false,
  stepLabel = null,
  onMintTestToken,
  onShieldSubmit,
  onMintAndShield,
}: ShieldFaucetModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [shieldAmount, setShieldAmount] = useState("100000");
  const [validationError, setValidationError] = useState<string | null>(null);

  const isTestnet = !wallet.connected || wallet.chainId === 97;
  const tokenSymbol = wallet.chainId === 56 ? "cUSDT" : "cUSDC";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    setValidationError(null);
    onClose();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const numeric = Number(shieldAmount.replace(/,/g, ""));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setValidationError("Enter a positive amount.");
      return;
    }
    setValidationError(null);
    if (isTestnet && onMintAndShield) {
      onMintAndShield(numeric);
      return;
    }
    onShieldSubmit?.(numeric);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      onCancel={handleClose}
      className="clearbook-dialog"
      aria-labelledby="shield-modal-title"
    >
      <div className="surface-popover p-6 text-ink-primary">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
          <h2
            id="shield-modal-title"
            className="font-serif text-2xl font-semibold leading-tight"
          >
            {isTestnet ? "Get test USDC" : `Convert to private ${tokenSymbol}`}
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

        {/* Clean balance summary (tonal surface, no nested borders) */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-md bg-bg-elevated p-3.5">
            <p className="text-xs text-ink-muted">Public USDC</p>
            <p className="mt-1 font-mono text-base font-semibold num-tabular text-ink-primary">
              {wallet.erc20BalanceUsd !== undefined
                ? formatUsd(wallet.erc20BalanceUsd)
                : "$0"}
            </p>
          </div>
          <div className="rounded-md bg-bg-elevated p-3.5">
            <p className="text-xs text-ink-muted">Private {tokenSymbol}</p>
            <p className="mt-1 font-mono text-base font-semibold num-tabular text-ink-primary">
              {wallet.cUsdcBalanceUsd !== undefined
                ? formatUsd(wallet.cUsdcBalanceUsd)
                : "Private"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="shield-amount-input"
              className="block text-sm font-medium text-ink-primary"
            >
              Amount ({tokenSymbol})
            </label>
            <input
              id="shield-amount-input"
              type="text"
              inputMode="decimal"
              value={shieldAmount}
              onChange={(event) => {
                setShieldAmount(event.target.value);
                if (validationError) setValidationError(null);
              }}
              aria-invalid={validationError ? "true" : undefined}
              className="mt-1.5 h-11 w-full rounded-md border border-border-strong bg-bg-surface px-3.5 font-mono text-sm font-semibold num-tabular text-ink-primary outline-none focus:border-accent"
              placeholder="100000"
            />
            {validationError ? (
              <p className="mt-1.5 text-xs font-medium text-status-danger">
                {validationError}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-ink-muted">
                {isTestnet
                  ? "Mints free test USDC and converts it into private cUSDC in one flow."
                  : `Converts your USDC into private ${tokenSymbol} for lending.`}
              </p>
            )}
          </div>

          {stepLabel ? (
            <p className="text-xs font-medium text-ink-secondary">{stepLabel}</p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
            {isTestnet && onMintTestToken ? (
              <button
                type="button"
                disabled={!wallet.connected || txPending}
                onClick={() => {
                  const numeric = Number(shieldAmount.replace(/,/g, ""));
                  const amt =
                    Number.isFinite(numeric) && numeric > 0 ? numeric : 100_000;
                  onMintTestToken(amt);
                }}
                className="press-btn hover-surface me-auto inline-flex h-10 items-center rounded-md px-3 text-xs font-medium text-ink-secondary hover-ink disabled:opacity-50"
              >
                Mint public only
              </button>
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
              disabled={!wallet.connected || txPending}
              className="press-btn hover-accent inline-flex h-10 items-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              {txPending
                ? "Processing..."
                : isTestnet
                  ? "Get test cUSDC"
                  : `Convert to ${tokenSymbol}`}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
