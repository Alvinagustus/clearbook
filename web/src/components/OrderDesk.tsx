"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Play,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { CopyValue } from "@/components/CopyValue";
import { FacilityStateBadge, SolvencyBadge } from "@/components/StatusBadge";
import {
  DisconnectedNotice,
  EmptyState,
  ErrorNotice,
  LoadingSkeleton,
} from "@/components/StateViews";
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
  onCreateFacility?: () => void;
  onDrawDown?: (facilityId: number) => void;
  onRepayFacility?: (facilityId: number, amountStr?: string) => void;
  prefilledRepayAmount?: string;
  onDecryptIssuerTotals?: (facilityId: number) => void;
  onPublishSolvency?: (facilityId: number) => void;
  onCancelExpired?: (facilityId: number) => void;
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
  onCreateFacility,
  onDrawDown,
  onRepayFacility,
  prefilledRepayAmount,
  onDecryptIssuerTotals,
  onPublishSolvency,
  onCancelExpired,
  onRetry,
}: OrderDeskProps) {
  const [selectedTrancheIndex, setSelectedTrancheIndex] = useState(1);
  const [amountInput, setAmountInput] = useState("10000");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [issuerPanelOpen, setIssuerPanelOpen] = useState(false);
  const [repayAmountInput, setRepayAmountInput] = useState("");

  useEffect(() => {
    setRepayAmountInput(prefilledRepayAmount ?? "");
  }, [prefilledRepayAmount, facility?.id]);

  if (uiState === "loading") {
    return (
      <section className="surface-card p-5 sm:p-6 min-w-0">
        <LoadingSkeleton rows={4} label="Loading selected facility desk" />
      </section>
    );
  }

  if (uiState === "error") {
    return (
      <section className="surface-card p-5 sm:p-6 min-w-0">
        <ErrorNotice
          title="Facility desk unavailable"
          message={
            errorMessage ||
            "Unable to read facility parameters from the contract. Retry when the RPC is responsive."
          }
          actionLabel="Retry"
          onAction={onRetry}
        />
      </section>
    );
  }

  if (!facility) {
    return (
      <section className="surface-card p-5 sm:p-6 min-w-0">
        <EmptyState
          title="Select a credit facility"
          description="Choose a note from the directory to inspect public yield tranches, submit a sealed commitment, or review clearing status."
        />
      </section>
    );
  }

  const activeTranche =
    facility.yieldTranchesBps[selectedTrancheIndex] ??
    facility.yieldTranchesBps[0];
  const isOpen = facility.state === "OPEN";
  const isCleared = facility.state === "CLEARED";
  const isDrawn = facility.state === "DRAWN";
  const isRepaid = facility.state === "REPAID";
  const isWrongChain =
    wallet.connected &&
    wallet.chainId !== undefined &&
    wallet.chainId !== wallet.expectedChainId;

  const executionSteps: ExecutionRailStep[] = [
    {
      id: "operator",
      stepNumber: 1,
      label: "Set ERC-7984 operator",
      detail: wallet.operatorApproved
        ? "ClearBook operator approval active"
        : "Authorize ClearBook.sol to transfer cUSDC",
      status:
        railStatuses?.operator && railStatuses.operator !== "idle"
          ? railStatuses.operator
          : wallet.operatorApproved
            ? "done"
            : "active",
    },
    {
      id: "encrypt",
      stepNumber: 2,
      label: "Browser encrypts amount before sending on-chain",
      detail:
        fheStatus === "single-thread"
          ? "Single-thread mode active (fallback)"
          : fheStatus === "loading"
            ? "Loading encryption module..."
            : fheStatus === "error"
              ? "FHEVM initialization failed"
              : "Local TFHE ciphertext proof ready",
      status:
        railStatuses?.encrypt && railStatuses.encrypt !== "idle"
          ? railStatuses.encrypt
          : fheStatus === "error"
            ? "error"
            : wallet.operatorApproved
              ? "active"
              : "idle",
    },
    {
      id: "submit",
      stepNumber: 3,
      label: `Submit sealed ticket on ${wallet.chainId === 56 ? "BSC Mainnet" : "BSC Testnet"}`,
      detail:
        activeStepLabel || "On-chain commitment stored as euint64 handle",
      status: railStatuses?.submit ?? "idle",
    },
  ];

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!wallet.connected) {
      onConnectWallet();
      return;
    }

    const numeric = Number(amountInput.replace(/,/g, ""));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setAmountError("Enter a commitment amount greater than $0.");
      return;
    }
    if (numeric > facility.ticketCapUsd) {
      setAmountError(
        `Ticket exceeds the ${formatUsd(facility.ticketCapUsd)} per-ticket cap.`
      );
      return;
    }

    setAmountError(null);
    onSubmitTicket?.(numeric, activeTranche, selectedTrancheIndex);
  };

  return (
    <section
      aria-labelledby="desk-facility-title"
      className="surface-card flex min-w-0 flex-col gap-6 p-6 sm:p-8"
    >
      {/* Facility Header & Metadata Strip */}
      <div className="border-b border-border-subtle pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-[0.8125rem] num-tabular text-ink-muted">
              {facility.code}
            </span>
            <FacilityStateBadge state={facility.state} />
            <SolvencyBadge solvency={facility.solvency} />
          </div>
          <span className="font-mono text-[0.8125rem] num-tabular text-ink-secondary">
            {facility.ticketCount} / {facility.maxTickets} tickets
          </span>
        </div>

        <h2
          id="desk-facility-title"
          className="mt-2.5 font-serif text-[clamp(1.75rem,2.4vw,2.25rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-ink-primary"
        >
          {facility.name}
        </h2>

        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-[0.8125rem] text-ink-muted">Issuer</dt>
            <dd className="mt-1">
              <CopyValue
                value={facility.issuerAddress}
                label="issuer address"
                head={5}
                tail={4}
              />
            </dd>
          </div>
          <div>
            <dt className="text-[0.8125rem] text-ink-muted">Tenor</dt>
            <dd className="mt-1 font-mono text-[0.875rem] font-medium num-tabular text-ink-primary">
              {facility.tenorDays} days
            </dd>
          </div>
          <div>
            <dt className="text-[0.8125rem] text-ink-muted">Maturity (UTC)</dt>
            <dd className="mt-1 font-mono text-[0.875rem] font-medium num-tabular text-ink-primary">
              {formatDateUtc(facility.maturityTimestamp)}
            </dd>
          </div>
          <div>
            <dt className="text-[0.8125rem] text-ink-muted">Ticket cap</dt>
            <dd className="mt-1 font-mono text-[0.875rem] font-medium num-tabular text-ink-primary">
              {formatUsd(facility.ticketCapUsd)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Inset Cryptographic Ledger Bar (single hairline-divided bar, zero nested boxes) */}
      <div className="grid grid-cols-1 divide-y divide-border-subtle border-y border-s-2 border-y-border-subtle border-s-brass bg-bg-inset sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.8125rem] font-medium text-ink-secondary">
              Target principal (euint64)
            </span>
            <Lock
              className="h-3.5 w-3.5 text-brass"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <div className="mt-1">
            <CopyValue
              value={facility.targetPrincipalHandle}
              label="target principal handle"
              head={10}
              tail={6}
            />
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.8125rem] font-medium text-ink-secondary">
              Max APR ceiling (euint16)
            </span>
            <Lock
              className="h-3.5 w-3.5 text-brass"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <div className="mt-1">
            <CopyValue
              value={facility.maxRateTierHandle}
              label="max APR ceiling handle"
              head={10}
              tail={6}
            />
          </div>
        </div>
      </div>

      {/* Disconnected state */}
      {!wallet.connected ? (
        <DisconnectedNotice
          description="Connect a BSC Testnet wallet to approve operator access, encrypt commitments in browser WASM, or manage issuer controls."
          onConnect={onConnectWallet}
        />
      ) : null}

      {/* Lender Sealed Ticket Form (OPEN state) */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[0.9375rem] font-semibold text-ink-primary">
              Public yield tranche
            </span>
            <span className="text-[0.8125rem] text-ink-muted">
              Select target APR tier
            </span>
          </div>

          {/* 5-button segmented control with brass active hairline */}
          <div
            role="radiogroup"
            aria-label="Public yield tranches"
            className="relative mt-2.5 grid grid-cols-5 rounded-[4px] border border-border-subtle bg-bg-elevated p-0.5"
          >
            <span
              aria-hidden="true"
              className="pill-thumb pointer-events-none absolute inset-y-0.5 start-0.5 w-[calc(20%-0.8px)] border-b-2 border-brass bg-bg-surface shadow-sm"
              style={{
                transform: `translateX(${selectedTrancheIndex * 100}%)`,
              }}
            />
            {facility.yieldTranchesBps.map((bps, idx) => {
              const selected = idx === selectedTrancheIndex;
              return (
                <button
                  key={bps}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!isOpen}
                  onClick={() => setSelectedTrancheIndex(idx)}
                  className={cn(
                    "relative z-10 inline-flex h-10 items-center justify-center rounded-[2px] font-mono text-[0.8125rem] font-semibold num-tabular transition-colors duration-150 sm:text-sm",
                    selected ? "text-ink-primary" : "text-ink-secondary hover-ink",
                    !isOpen && "cursor-not-allowed opacity-60"
                  )}
                >
                  {formatTrancheLabel(bps)}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[0.8125rem] text-ink-muted">
            Yield tranches are public tiers. Commitment amounts, issuer target
            principal, and max APR ceiling remain encrypted (euint64).
          </p>
        </div>

        {/* Commitment amount input */}
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="commitment-amount-input"
              className="text-[0.9375rem] font-semibold text-ink-primary"
            >
              Commitment amount ({wallet.chainId === 56 ? "cUSDT" : "cUSDC"})
            </label>
            <div className="flex items-center gap-2.5 text-[0.8125rem] text-ink-secondary">
              <span className="font-mono num-tabular">
                Balance:{" "}
                {wallet.cUsdcBalanceUsd !== undefined
                  ? formatUsd(wallet.cUsdcBalanceUsd)
                  : wallet.connected
                    ? "Encrypted"
                    : "$0"}
              </span>
              {wallet.connected &&
              (wallet.cUsdcBalanceUsd === undefined ||
                wallet.cUsdcBalanceUsd === 0) ? (
                <button
                  type="button"
                  onClick={onOpenShieldModal}
                  className="font-semibold text-accent underline underline-offset-4"
                >
                  Get test cUSDC
                </button>
              ) : null}
            </div>
          </div>

          <div className="relative mt-2">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 start-4 flex items-center font-mono text-2xl font-medium text-ink-muted"
            >
              $
            </span>
            <input
              id="commitment-amount-input"
              type="text"
              inputMode="decimal"
              disabled={!isOpen}
              value={amountInput}
              onChange={(event) => {
                setAmountInput(event.target.value);
                if (amountError) setAmountError(null);
              }}
              aria-invalid={amountError ? "true" : undefined}
              aria-describedby={
                amountError ? "commitment-error" : "commitment-hint"
              }
              className="w-full rounded-[4px] border border-border-control bg-bg-surface py-3.5 pe-4 ps-10 font-mono text-2xl font-semibold num-tabular text-ink-primary disabled:cursor-not-allowed disabled:bg-bg-inset disabled:opacity-60 sm:text-3xl"
              placeholder="2500000"
            />
          </div>

          {amountError ? (
            <p
              id="commitment-error"
              className="mt-2 text-[0.8125rem] font-medium text-status-danger"
            >
              {amountError}
            </p>
          ) : (
            <p id="commitment-hint" className="mt-2 text-[0.8125rem] text-ink-muted">
              Maximum ticket cap: {formatUsd(facility.ticketCapUsd)}. All
              intermediate coupon products are bounded safely inside euint64.
            </p>
          )}
        </div>

        {/* Hairline-divided 3-step execution ledger (redundant operator button removed) */}
        <div className="border-y border-border-subtle py-4">
          <ol className="divide-y divide-border-subtle">
            {executionSteps.map((step) => (
              <li
                key={step.id}
                className="flex items-start gap-3.5 py-2.5 first:pt-0 last:pb-0 text-sm"
              >
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] border font-mono text-[0.75rem] font-semibold num-tabular",
                    step.status === "done"
                      ? "border-status-ok bg-status-ok-soft text-status-ok"
                      : step.status === "active"
                        ? "border-brass bg-brass-soft text-brass"
                        : step.status === "error"
                          ? "border-status-danger bg-status-danger-soft text-status-danger"
                          : "border-border-control bg-bg-surface text-ink-muted"
                  )}
                  aria-hidden="true"
                >
                  {step.status === "done" ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  ) : (
                    step.stepNumber
                  )}
                </span>
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      step.status === "error"
                        ? "text-status-danger"
                        : "text-ink-primary"
                    )}
                  >
                    {step.label}
                  </p>
                  <p className="text-[0.8125rem] text-ink-secondary">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Single clean Primary CTA + Synchronous FHE Book Clearing */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="submit"
            disabled={wallet.connected && (!isOpen || isWrongChain || txPending)}
            aria-busy={txPending || undefined}
            className="press-btn hover-accent inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[4px] bg-accent px-6 text-[0.9375rem] font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Lock className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>
              {!wallet.connected
                ? "Connect wallet"
                : txPending
                  ? "Submitting ticket..."
                  : isOpen
                    ? "Submit sealed ticket"
                    : "Book closed"}
            </span>
          </button>

          <button
            type="button"
            disabled={
              !isOpen ||
              !wallet.connected ||
              !wallet.isIssuer ||
              isWrongChain ||
              txPending ||
              facility.ticketCount === 0
            }
            onClick={() => onClearBook?.(facility.id)}
            className="press-btn hover-surface inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-[4px] border border-border-control bg-bg-surface px-5 text-[0.9375rem] font-semibold text-ink-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Clear book in FHE</span>
          </button>
        </div>

        <p className="text-[0.8125rem] text-ink-muted">
          Clear book runs in one synchronous on-chain FHE transaction with no
          async KMS wait. Worst-case 8 tickets x 5 tiers uses 65.1% global HCU.
        </p>
      </form>

      {/* Contextual Issuer Controls Drawer / Panel */}
      <div className="border-t border-border-subtle pt-5">
        <button
          type="button"
          onClick={() => setIssuerPanelOpen((prev) => !prev)}
          aria-expanded={issuerPanelOpen}
          className="press-btn hover-surface flex w-full items-center justify-between gap-2 rounded-[4px] border border-border-subtle bg-bg-inset px-4 py-3 text-start"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-brass"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="text-sm font-semibold text-ink-primary">
              Issuer controls
            </span>
            <span className="hidden sm:inline text-[0.8125rem] text-ink-muted">
              Facility lifecycle &amp; solvency proof
            </span>
          </div>
          {issuerPanelOpen ? (
            <ChevronUp
              className="h-4 w-4 shrink-0 text-ink-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          ) : (
            <ChevronDown
              className="h-4 w-4 shrink-0 text-ink-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          )}
        </button>

        {issuerPanelOpen ? (
          <div className="mt-4 space-y-4 border-t border-border-subtle pt-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={txPending}
                onClick={onCreateFacility}
                className="press-btn hover-surface inline-flex min-h-[40px] items-center justify-center rounded-[4px] border border-border-control bg-bg-inset px-4 text-[0.8125rem] font-semibold text-ink-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Create facility
              </button>

              <button
                type="button"
                disabled={!isCleared || !wallet.isIssuer || txPending}
                onClick={() => onDrawDown?.(facility.id)}
                className="press-btn hover-surface inline-flex min-h-[40px] items-center justify-center rounded-[4px] border border-border-control bg-bg-surface px-4 text-[0.8125rem] font-semibold text-ink-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Draw down raised principal
              </button>

              <button
                type="button"
                disabled={(!isDrawn && !isCleared) || !wallet.isIssuer || txPending}
                onClick={() => onDecryptIssuerTotals?.(facility.id)}
                className="press-btn hover-surface inline-flex min-h-[40px] items-center justify-center rounded-[4px] border border-border-control bg-bg-surface px-4 text-[0.8125rem] font-semibold text-ink-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Decrypt clearing totals
              </button>

              <button
                type="button"
                disabled={(!isRepaid && !isDrawn && !facility.hasRepaymentSubmission) || txPending}
                onClick={() => onPublishSolvency?.(facility.id)}
                className="press-btn hover-surface inline-flex min-h-[40px] items-center justify-center rounded-[4px] border border-border-control bg-bg-surface px-4 text-[0.8125rem] font-semibold text-ink-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Verify 1-bit solvency proof
              </button>
            </div>

            {wallet.isIssuer && (isDrawn || isCleared) ? (
              <div className="flex flex-wrap items-center gap-2.5 border-t border-border-subtle pt-4">
                <input
                  type="text"
                  inputMode="decimal"
                  value={repayAmountInput}
                  onChange={(e) => setRepayAmountInput(e.target.value)}
                  placeholder="Exact repayment USD (e.g. 50308.21)"
                  aria-label="Exact repayment amount in USD"
                  className="min-w-0 flex-1 rounded-[4px] border border-border-control bg-bg-surface px-3.5 py-2.5 font-mono text-[0.8125rem] num-tabular text-ink-primary"
                />
                <button
                  type="button"
                  disabled={txPending}
                  onClick={() => {
                    const cleaned = repayAmountInput.trim().replace(/,/g, "");
                    if (cleaned) {
                      onRepayFacility?.(facility.id, cleaned);
                    } else {
                      onRepayFacility?.(facility.id);
                    }
                  }}
                  className="press-btn hover-surface inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-[4px] border border-border-control bg-bg-surface px-4 text-[0.8125rem] font-semibold text-ink-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Repay principal + interest
                </button>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4">
              <p className="max-w-[48ch] text-[0.8125rem] text-ink-secondary">
                Repayment note: partial or underfunded transfers auto-refund
                safely without moving facility state.
              </p>
              <button
                type="button"
                disabled={!isOpen || !wallet.connected || isWrongChain || txPending}
                onClick={() => onCancelExpired?.(facility.id)}
                className="press-btn inline-flex min-h-[36px] items-center gap-1.5 rounded-[4px] border border-status-danger/50 bg-status-danger-soft px-3.5 text-[0.8125rem] font-semibold text-status-danger disabled:cursor-not-allowed disabled:opacity-50"
              >
                <XCircle
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>Cancel expired facility</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
