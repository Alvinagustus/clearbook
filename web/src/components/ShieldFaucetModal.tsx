"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRightLeft, Coins, X } from "lucide-react";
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

  const isTestnet = wallet.chainId === 97;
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
      setValidationError("Enter a positive amount to shield.");
      return;
    }
    setValidationError(null);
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
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
              Confidential settlement rail
            </p>
            <h2
              id="shield-modal-title"
              className="mt-1 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
            >
              {isTestnet ? "Testnet faucet & shield" : `Shield ${tokenSymbol}`}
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

        {/* Balance snapshot */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border-subtle bg-bg-inset p-3.5">
            <p className="text-xs font-medium text-ink-muted">
              Public ERC-20 balance
            </p>
            <p className="mt-1 font-mono text-base font-semibold num-tabular text-ink-primary">
              {wallet.erc20BalanceUsd !== undefined
                ? formatUsd(wallet.erc20BalanceUsd)
                : "$0"}
            </p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-bg-inset p-3.5">
            <p className="text-xs font-medium text-ink-muted">
              Encrypted {tokenSymbol} balance
            </p>
            <p className="mt-1 font-mono text-base font-semibold num-tabular text-ink-primary">
              {wallet.cUsdcBalanceUsd !== undefined
                ? formatUsd(wallet.cUsdcBalanceUsd)
                : "$0"}
            </p>
          </div>
        </div>

        {/* Testnet-only faucet strictly gated on chainId === 97 */}
        {isTestnet ? (
          <div className="mt-5 rounded-lg border border-border-subtle bg-bg-elevated/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-primary">
                  BSC Testnet faucet
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Mints test cUSDCMock on chain 97 only. Hidden on BSC Mainnet.
                </p>
              </div>
              <button
                type="button"
                disabled={!wallet.connected || txPending}
                onClick={() => {
                  const numeric = Number(shieldAmount.replace(/,/g, ""));
                  const amt =
                    Number.isFinite(numeric) && numeric > 0 ? numeric : 100_000;
                  onMintTestToken?.(amt);
                }}
                className="press-btn hover-surface inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-border-control bg-bg-surface px-3.5 text-xs font-semibold text-ink-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Coins
                  className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{txPending ? "Working..." : "Mint test USDC"}</span>
              </button>
              {onMintAndShield ? (
                <button
                  type="button"
                  disabled={!wallet.connected || txPending}
                  onClick={() => {
                    const numeric = Number(shieldAmount.replace(/,/g, ""));
                    if (!Number.isFinite(numeric) || numeric <= 0) {
                      setValidationError("Enter a positive amount to mint & wrap.");
                      return;
                    }
                    setValidationError(null);
                    onMintAndShield(numeric);
                  }}
                  className="press-btn hover-accent inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>1-click Mint &amp; Shield</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Shield form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="shield-amount-input"
              className="block text-sm font-medium text-ink-primary"
            >
              Amount to wrap into {tokenSymbol}
            </label>
            <input
              id="shield-amount-input"
              type="text"
              inputMode="decimal"
              value={shieldAmount}
              onChange={(event) => setShieldAmount(event.target.value)}
              aria-invalid={validationError ? "true" : undefined}
              aria-describedby={
                validationError ? "shield-amount-error" : "shield-amount-hint"
              }
              className="mt-1.5 w-full rounded-lg border border-border-control bg-bg-surface px-3.5 py-2.5 font-mono font-semibold num-tabular text-ink-primary"
              placeholder="100000"
            />
            {validationError ? (
              <p
                id="shield-amount-error"
                className="mt-1.5 text-xs font-medium text-status-danger"
              >
                {validationError}
              </p>
            ) : (
              <p
                id="shield-amount-hint"
                className="mt-1.5 text-xs text-ink-muted"
              >
                Wraps ERC-20 liquidity into ERC-7984 confidential balance via
                the deployed wrapper contract.
              </p>
            )}
          </div>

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
              Close
            </button>
            <button
              type="submit"
              disabled={!wallet.connected || txPending}
              className="press-btn hover-accent inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowRightLeft
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{txPending ? "Processing..." : `Shield ${tokenSymbol}`}</span>
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
