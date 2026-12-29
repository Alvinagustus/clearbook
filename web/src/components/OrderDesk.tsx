"use client";

import { useState } from "react";
import { CopyValue } from "@/components/CopyValue";
import { FacilityStateBadge } from "@/components/StatusBadge";
import { EmptyState, ErrorNotice } from "@/components/StateViews";
import { PROTOCOL_LIMITS } from "@/lib/proofData";
import {
  cn,
  formatDateUtc,
  formatTrancheLabel,
  formatUsd,
} from "@/lib/utils";
import type {
  ExecutionRailStep,
  FacilitySummary,
  FheStatus,
  UiState,
  WalletSummary,
  YieldTrancheBps,
} from "@/types/clearbook";

interface OrderDeskProps {
  facility: FacilitySummary | null;
  wallet: WalletSummary;
  fheStatus: FheStatus;
  uiState: UiState;
  errorMessage?: string;
  txPending?: boolean;
  activeStepLabel?: string | null;
  railStatuses?: Record<ExecutionRailStep["id"], ExecutionRailStep["status"]>;
  onConnectWallet: () => void;
  onOpenShieldModal: () => void;
  onSetOperator?: () => void;
  onSubmitTicket?: (
    amountUsd: number,
    trancheBps: YieldTrancheBps,
    tierIndex: number
  ) => void;
  onClearBook?: (facilityId: number) => void;
  onPublishSolvency?: (facilityId: number) => void;
  onRetry?: () => void;
}

export function OrderDesk({
  facility,
  wallet,
  fheStatus,
  uiState,
  errorMessage,
  txPending = false,
  activeStepLabel = null,
  railStatuses,
  onConnectWallet,
  onOpenShieldModal,
  onSetOperator,
  onSubmitTicket,
  onClearBook,
  onPublishSolvency,
  onRetry,
}: OrderDeskProps) {
  const [selectedTrancheIndex, setSelectedTrancheIndex] = useState(1);
  const [amountInput, setAmountInput] = useState("10000");
  const [amountError, setAmountError] = useState<string | null>(null);

  if (uiState === "error") {
    return (
      <section className="surface-card min-w-0 p-6 sm:p-8">
        <ErrorNotice
          title="Loan details unavailable"
          message={
            errorMessage ||
            "Unable to load this loan right now. Try again in a moment."
          }
          actionLabel="Try again"
          onAction={onRetry}
        />
      </section>
    );
  }

  if (!facility) {
    return (
      <section className="surface-card min-w-0 p-6 sm:p-8">
        <EmptyState
          title="Select a loan"
          description="Choose a loan from the list to view its details or submit a private offer."
        />
      </section>
    );
  }

  const activeTranche =
    facility.yieldTranchesBps[selectedTrancheIndex] ??
    facility.yieldTranchesBps[0];
  const isOpen = facility.state === "OPEN";
  const isWrongChain =
    wallet.connected &&
    wallet.chainId !== undefined &&
    wallet.chainId !== wallet.expectedChainId;

  const numericAmount = Number(amountInput.replace(/,/g, ""));

  const validateAmount = (raw: string): number | null => {
    const cleaned = raw.replace(/,/g, "").trim();
    if (!cleaned) {
      setAmountError("Enter an offer amount in cUSDC.");
      return null;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setAmountError("Enter a valid positive amount.");
      return null;
    }
    if (parsed > PROTOCOL_LIMITS.maxTicketUsd) {
      setAmountError(
        `Maximum offer size is ${formatUsd(PROTOCOL_LIMITS.maxTicketUsd)}.`
      );
      return null;
    }
    setAmountError(null);
    return parsed;
  };

  const handleSubmitOffer = () => {
    if (!wallet.connected) {
      onConnectWallet();
      return;
    }
    if (isWrongChain) return;
    if (!wallet.operatorApproved) {
      onSetOperator?.();
      return;
    }
    const parsed = validateAmount(amountInput);
    if (parsed === null) return;
    onSubmitTicket?.(parsed, activeTranche, selectedTrancheIndex);
  };

  const approveStatus =
    railStatuses?.operator ?? (wallet.operatorApproved ? "done" : "pending");
  const encryptStatus = railStatuses?.encrypt ?? "pending";
  const submitStatus = railStatuses?.submit ?? "pending";

  const primaryDisabled =
    wallet.connected &&
    (txPending ||
      !isOpen ||
      isWrongChain ||
      facility.ticketCount >= facility.maxTickets ||
      fheStatus === "error" ||
      (wallet.operatorApproved &&
        (!Number.isFinite(numericAmount) || numericAmount <= 0)));

  const primaryLabel = !wallet.connected
    ? "Connect wallet"
    : !isOpen
      ? "Loan closed"
      : txPending
        ? activeStepLabel || "Submitting offer..."
        : facility.ticketCount >= facility.maxTickets
          ? "Loan full"
          : !wallet.operatorApproved
            ? "Approve & continue"
            : "Submit private offer";

  return (
    <section
      aria-labelledby="selected-loan-heading"
      className="surface-card flex min-w-0 flex-col gap-7 p-6 sm:p-8 lg:min-h-[650px]"
    >
      {/* Loan Header & Clean Metadata Summary */}
      <header className="flex flex-col gap-5 border-b border-border-subtle pb-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2
            id="selected-loan-heading"
            className="font-serif text-[1.625rem] font-semibold leading-tight text-ink-primary sm:text-[1.75rem]"
          >
            {facility.name}
          </h2>
          <FacilityStateBadge state={facility.state} />
        </div>

        <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-ink-muted">Borrower</dt>
            <dd className="mt-1">
              <CopyValue
                value={facility.issuerAddress}
                label="borrower address"
                head={6}
                tail={4}
              />
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-muted">Duration</dt>
            <dd className="mt-1 text-sm font-semibold text-ink-primary num-tabular">
              {facility.tenorDays} days
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-muted">Due date</dt>
            <dd className="mt-1 text-sm font-semibold text-ink-primary num-tabular">
              {formatDateUtc(facility.maturityTimestamp)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-muted">Max offer</dt>
            <dd className="mt-1 text-sm font-semibold text-ink-primary num-tabular">
              {formatUsd(PROTOCOL_LIMITS.maxTicketUsd)}
            </dd>
          </div>
        </dl>
      </header>

      {/* Two Subtle Tonal Privacy Indicators */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-md bg-bg-elevated px-4 py-3">
          <span className="text-xs font-medium text-ink-secondary">
            Target loan size
          </span>
          <span className="text-sm font-semibold text-ink-primary">
            Private
          </span>
        </div>
        <div className="flex items-center justify-between rounded-md bg-bg-elevated px-4 py-3">
          <span className="text-xs font-medium text-ink-secondary">
            Max interest rate
          </span>
          <span className="text-sm font-semibold text-ink-primary">
            Private
          </span>
        </div>
      </div>

      {/* Show Offer Form ONLY when loan is Open; otherwise show clean status + Verify repayment */}
      {isOpen ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-ink-primary">
              Submit a private offer
            </h3>
            <span className="text-xs text-ink-muted">
              Your dollar amount stays hidden from other lenders
            </span>
          </div>

          {/* Interest rate selector */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-ink-secondary">
              Select interest rate (APR)
            </span>
            <div
              role="radiogroup"
              aria-label="Interest rate"
              className="grid grid-cols-3 gap-2 sm:grid-cols-5"
            >
              {facility.yieldTranchesBps.map((rateBps, index) => {
                const selected = index === selectedTrancheIndex;
                return (
                  <button
                    key={rateBps}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={txPending}
                    onClick={() => setSelectedTrancheIndex(index)}
                    className={cn(
                      "press-btn h-12 rounded-md text-sm font-semibold num-tabular disabled:opacity-50",
                      selected
                        ? "bg-accent text-accent-ink"
                        : "bg-bg-elevated text-ink-primary hover:bg-bg-inset"
                    )}
                  >
                    {formatTrancheLabel(rateBps)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dollar amount input */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="offer-amount-input"
                className="text-xs font-medium text-ink-secondary"
              >
                Offer amount
              </label>
              <button
                type="button"
                onClick={onOpenShieldModal}
                className="text-xs font-medium text-accent underline underline-offset-4"
              >
                Need test funds? Get test USDC
              </button>
            </div>

            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute start-4 font-serif text-2xl text-ink-muted"
              >
                $
              </span>
              <input
                id="offer-amount-input"
                type="text"
                inputMode="decimal"
                value={amountInput}
                disabled={txPending}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  if (amountError) setAmountError(null);
                }}
                onBlur={() => {
                  if (amountInput.trim()) validateAmount(amountInput);
                }}
                placeholder="10000"
                aria-invalid={Boolean(amountError)}
                className={cn(
                  "h-14 w-full rounded-md border bg-bg-surface pe-20 ps-9 font-serif text-2xl font-semibold text-ink-primary num-tabular outline-none transition-colors disabled:opacity-50",
                  amountError
                    ? "border-status-danger"
                    : "border-border-strong focus:border-accent"
                )}
              />
              <span className="pointer-events-none absolute end-4 text-sm font-medium text-ink-muted">
                cUSDC
              </span>
            </div>

            {amountError ? (
              <p role="alert" className="text-xs font-medium text-status-danger">
                {amountError}
              </p>
            ) : null}
          </div>

          {/* Compact 3-Step Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border-subtle py-3 text-xs font-medium">
            <span
              className={cn(
                approveStatus === "done"
                  ? "text-solvency-repaid font-semibold"
                  : approveStatus === "active"
                    ? "text-accent font-semibold"
                    : "text-ink-muted"
              )}
            >
              1. Approve{approveStatus === "done" ? " ✓" : ""}
            </span>
            <span
              className={cn(
                encryptStatus === "done"
                  ? "text-solvency-repaid font-semibold"
                  : encryptStatus === "active"
                    ? "text-accent font-semibold"
                    : "text-ink-muted"
              )}
            >
              2. Hide amount{encryptStatus === "done" ? " ✓" : ""}
            </span>
            <span
              className={cn(
                submitStatus === "done"
                  ? "text-solvency-repaid font-semibold"
                  : submitStatus === "active"
                    ? "text-accent font-semibold"
                    : "text-ink-muted"
              )}
            >
              3. Submit offer{submitStatus === "done" ? " ✓" : ""}
            </span>
          </div>

          {/* ONE Filled Primary Button + Secondary Match Action */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={primaryDisabled}
              onClick={handleSubmitOffer}
              className="press-btn hover-accent inline-flex h-11 flex-1 items-center justify-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              {primaryLabel}
            </button>

            {facility.ticketCount > 0 ? (
              <button
                type="button"
                disabled={!wallet.connected || isWrongChain || txPending}
                onClick={() => onClearBook?.(facility.id)}
                className="press-btn hover-surface inline-flex h-11 items-center justify-center rounded-md border border-border-strong bg-bg-surface px-5 text-sm font-medium text-ink-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Close &amp; match offers
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-6 border-t border-border-subtle pt-6">
          <div className="flex flex-col gap-2">
            <h3 className="text-base font-semibold text-ink-primary">
              {facility.state === "REPAID"
                ? "Loan repaid"
                : facility.state === "CANCELLED"
                  ? "Loan cancelled"
                  : "Offer collection closed"}
            </h3>
            <p className="max-w-xl text-sm leading-relaxed text-ink-secondary">
              {facility.state === "REPAID"
                ? "This loan has been repaid by the borrower. If you funded it, claim your principal and interest in My offers below."
                : facility.state === "CANCELLED"
                  ? "This loan was cancelled before matching. Claim your full refund in My offers below."
                  : "Offers for this loan have already been matched. Check My offers below to reveal your accepted amount or claim any unused refund."}
            </p>
          </div>

          {facility.state === "REPAID" ? (
            <div className="border-t border-border-subtle pt-5">
              <span className="text-xs font-medium text-solvency-repaid">
                Repayment verified on BNB Chain via Zama Relayer.
              </span>
            </div>
          ) : facility.hasRepaymentSubmission && facility.repaidFlagHandle ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
              <span className="text-xs text-ink-muted">
                Check public repayment status via Zama Relayer
              </span>
              <button
                type="button"
                disabled={txPending}
                onClick={() => onPublishSolvency?.(facility.id)}
                className="press-btn hover-surface inline-flex h-10 shrink-0 items-center rounded-md border border-border-strong bg-bg-surface px-4 text-xs font-semibold text-ink-primary disabled:opacity-50"
              >
                Verify repayment
              </button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
