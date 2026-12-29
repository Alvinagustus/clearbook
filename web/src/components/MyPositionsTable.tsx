"use client";

import { Eye, KeyRound, Lock, Unlock } from "lucide-react";
import { FacilityStateBadge } from "@/components/StatusBadge";
import {
  DisconnectedNotice,
  EmptyState,
  ErrorNotice,
  LoadingSkeleton,
} from "@/components/StateViews";
import { cn, formatTrancheLabel, formatUsd } from "@/lib/utils";
import type { LenderPosition, UiState } from "@/types/clearbook";

interface MyPositionsTableProps {
  positions: readonly LenderPosition[];
  connected: boolean;
  decrypted: boolean;
  decrypting?: boolean;
  txPending?: boolean;
  uiState: UiState;
  errorMessage?: string;
  onConnectWallet: () => void;
  onToggleDecrypt: () => void;
  onClaimRefund?: (positionId: string) => void;
  onClaimRepayment?: (positionId: string) => void;
  onOpenAuditorModal: (
    facilityId: number,
    facilityName: string,
    ticketId?: number
  ) => void;
  onRetry?: () => void;
}

const MASKED_CELL = "•••••••• (FHE)";

export function MyPositionsTable({
  positions,
  connected,
  decrypted,
  decrypting = false,
  txPending = false,
  uiState,
  errorMessage,
  onConnectWallet,
  onToggleDecrypt,
  onClaimRefund,
  onClaimRepayment,
  onOpenAuditorModal,
  onRetry,
}: MyPositionsTableProps) {
  return (
    <section
      id="positions"
      aria-labelledby="positions-heading"
      className="min-w-0 border-t border-border-strong pt-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
        <h2
          id="positions-heading"
          className="font-serif text-[clamp(1.65rem,2.2vw,2.15rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink-primary"
        >
          My tickets &amp; allocations
        </h2>

        <button
          type="button"
          disabled={!connected || positions.length === 0 || decrypting}
          onClick={onToggleDecrypt}
          className={cn(
            "press-btn inline-flex min-h-[40px] items-center gap-2 rounded-[4px] border px-4 text-[0.8125rem] font-semibold disabled:cursor-not-allowed disabled:opacity-50",
            decrypted
              ? "border-brass bg-brass-soft text-ink-primary"
              : "border-border-control bg-bg-surface text-ink-primary hover-surface"
          )}
        >
          {decrypted ? (
            <Unlock
              className="h-3.5 w-3.5 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
          ) : (
            <KeyRound
              className="h-3.5 w-3.5 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
          )}
          <span>
            {decrypting
              ? "Decrypting..."
              : decrypted
                ? "Mask allocations"
                : "Decrypt allocations (EIP-712)"}
          </span>
        </button>
      </div>

      <div>
        {!connected ? (
          <DisconnectedNotice
            description="Connect your wallet to inspect sealed commitments, decrypt private fills with EIP-712, or grant compliance audit access."
            onConnect={onConnectWallet}
          />
        ) : uiState === "loading" ? (
          <LoadingSkeleton rows={3} label="Loading lender positions" />
        ) : uiState === "error" ? (
          <ErrorNotice
            title="Could not load positions"
            message={
              errorMessage ||
              "Failed to fetch ticket handles from the contract. Retry when ready."
            }
            actionLabel="Retry"
            onAction={onRetry}
          />
        ) : uiState === "empty" || positions.length === 0 ? (
          <EmptyState
            title="No tickets submitted"
            description="Select an open facility above to encrypt and submit a sealed commitment."
          />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="My tickets and allocations"
            className="overflow-x-auto border-y border-border-subtle bg-bg-surface"
          >
            <table className="w-full min-w-[820px] border-collapse text-start text-[0.9375rem]">
              <thead className="border-b border-border-strong bg-bg-inset/70 text-[0.8125rem] font-semibold text-ink-secondary">
                <tr>
                  <th className="px-5 py-3.5 text-start">Facility</th>
                  <th className="px-4 py-3.5 text-start">Tranche</th>
                  <th className="px-4 py-3.5 text-end">Committed</th>
                  <th className="px-4 py-3.5 text-end">Filled</th>
                  <th className="px-4 py-3.5 text-end">Refund</th>
                  <th className="px-4 py-3.5 text-end">Accrued coupon</th>
                  <th className="px-5 py-3.5 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {positions.map((pos) => {
                  const canClaimRefund =
                    (pos.facilityState === "CLEARED" ||
                      pos.facilityState === "DRAWN" ||
                      pos.facilityState === "REPAID" ||
                      pos.facilityState === "CANCELLED") &&
                    !pos.refundClaimed;
                  const canClaimRepayment =
                    pos.facilityState === "REPAID" && !pos.repaymentClaimed;

                  return (
                    <tr key={pos.id} className="hover-surface">
                      <td className="px-5 py-4 align-middle">
                        <div className="flex flex-col gap-1.5">
                          <span className="font-semibold text-ink-primary">
                            {pos.facilityName}
                          </span>
                          <div>
                            <FacilityStateBadge state={pos.facilityState} />
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 align-middle font-mono text-[0.875rem] font-medium num-tabular text-ink-primary">
                        {formatTrancheLabel(pos.trancheBps)}
                      </td>

                      <td className="px-4 py-4 text-end align-middle font-mono text-[0.875rem] num-tabular">
                        {decrypted && pos.decryptedCommitmentUsd !== undefined ? (
                          <span className="text-ink-primary">
                            {formatUsd(pos.decryptedCommitmentUsd)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-ink-muted">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            {MASKED_CELL}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-end align-middle font-mono text-[0.875rem] num-tabular">
                        {decrypted && pos.decryptedFilledUsd !== undefined ? (
                          <span className="text-ink-primary">
                            {formatUsd(pos.decryptedFilledUsd)}
                          </span>
                        ) : (
                          <span className="text-ink-muted">{MASKED_CELL}</span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-end align-middle font-mono text-[0.875rem] num-tabular">
                        {decrypted && pos.decryptedRefundUsd !== undefined ? (
                          <span className="text-ink-primary">
                            {formatUsd(pos.decryptedRefundUsd)}
                          </span>
                        ) : (
                          <span className="text-ink-muted">{MASKED_CELL}</span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-end align-middle font-mono text-[0.875rem] num-tabular">
                        {decrypted && pos.decryptedCouponUsd !== undefined ? (
                          <span className="text-solvency-repaid font-medium">
                            {formatUsd(pos.decryptedCouponUsd, 2)}
                          </span>
                        ) : (
                          <span className="text-ink-muted">{MASKED_CELL}</span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-end align-middle">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={!canClaimRefund || txPending}
                            onClick={() => onClaimRefund?.(pos.id)}
                            className="press-btn hover-surface inline-flex h-8 items-center rounded-[3px] border border-border-control bg-bg-surface px-3 text-[0.8125rem] font-medium text-ink-primary disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                          >
                            {pos.refundClaimed
                              ? "Refunded"
                              : "Claim refund"}
                          </button>

                          <button
                            type="button"
                            disabled={!canClaimRepayment || txPending}
                            onClick={() => onClaimRepayment?.(pos.id)}
                            className="press-btn hover-surface inline-flex h-8 items-center rounded-[3px] border border-border-control bg-bg-surface px-3 text-[0.8125rem] font-medium text-ink-primary disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                          >
                            {pos.repaymentClaimed
                              ? "Repaid"
                              : "Claim repayment"}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onOpenAuditorModal(
                                pos.facilityId,
                                pos.facilityName,
                                pos.ticketId
                              )
                            }
                            className="press-btn hover-surface inline-flex h-8 items-center gap-1 rounded-[3px] border border-border-subtle bg-bg-inset px-3 text-[0.8125rem] font-medium text-ink-secondary hover-ink whitespace-nowrap"
                            title="Grant read-only FHE decryption access to a compliance auditor"
                          >
                            <Eye
                              className="h-3.5 w-3.5 shrink-0"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>Audit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
