"use client";

import { useState } from "react";
import { FacilityStateBadge } from "@/components/StatusBadge";
import {
  DisconnectedNotice,
  EmptyState,
  ErrorNotice,
} from "@/components/StateViews";
import { formatTrancheLabel, formatUsd } from "@/lib/utils";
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

const INITIAL_ROWS = 5;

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
  const [showAll, setShowAll] = useState(false);

  const visiblePositions = showAll
    ? positions
    : positions.slice(0, INITIAL_ROWS);
  const hiddenCount = positions.length - visiblePositions.length;

  return (
    <section
      id="my-offers"
      aria-labelledby="my-offers-heading"
      className="border-t border-border-subtle pt-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <h2
          id="my-offers-heading"
          className="font-serif text-[1.5rem] font-semibold text-ink-primary"
        >
          My offers
        </h2>

        {connected && positions.length > 0 ? (
          <button
            type="button"
            disabled={decrypting}
            onClick={onToggleDecrypt}
            className="press-btn hover-surface inline-flex h-9 items-center rounded-md border border-border-strong bg-bg-surface px-4 text-xs font-semibold text-ink-primary disabled:opacity-50"
          >
            {decrypting
              ? "Revealing..."
              : decrypted
                ? "Hide my numbers"
                : "Reveal my numbers"}
          </button>
        ) : null}
      </div>

      {!connected ? (
        <DisconnectedNotice
          description="Connect your wallet to see your submitted offers, reveal your private numbers, or claim payouts."
          onConnect={onConnectWallet}
        />
      ) : uiState === "error" ? (
        <ErrorNotice
          title="Could not load your offers"
          message={
            errorMessage ||
            "Unable to load your offers right now. Try again in a moment."
          }
          actionLabel="Try again"
          onAction={onRetry}
        />
      ) : positions.length === 0 ? (
        <EmptyState
          title="No offers yet"
          description="Select an open loan above to submit your first private offer."
        />
      ) : (
        <>
          <div
            tabIndex={0}
            role="region"
            aria-label="My offers table"
            className="overflow-x-auto border-y border-border-subtle"
          >
            <table className="w-full min-w-[720px] border-collapse text-start text-sm">
              <thead className="border-b border-border-subtle text-xs font-medium text-ink-muted">
                <tr>
                  <th scope="col" className="py-3 pe-4 text-start">
                    Loan
                  </th>
                  <th scope="col" className="px-4 py-3 text-start">
                    Rate
                  </th>
                  <th scope="col" className="px-4 py-3 text-end">
                    Offered
                  </th>
                  <th scope="col" className="px-4 py-3 text-end">
                    Accepted
                  </th>
                  <th scope="col" className="px-4 py-3 text-end">
                    Refund
                  </th>
                  <th scope="col" className="px-4 py-3 text-end">
                    Interest
                  </th>
                  <th scope="col" className="py-3 ps-4 text-end">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {visiblePositions.map((pos) => {
                  const hasKnownZeroRefund =
                    decrypted && pos.decryptedRefundUsd === 0;
                  const canClaimRefund =
                    !pos.refundClaimed &&
                    !hasKnownZeroRefund &&
                    (pos.facilityState === "CLEARED" ||
                      pos.facilityState === "DRAWN" ||
                      pos.facilityState === "REPAID" ||
                      pos.facilityState === "CANCELLED");
                  const isRepaidLoan = pos.facilityState === "REPAID";
                  const hasFilledAllocation =
                    pos.decryptedFilledUsd === undefined ||
                    pos.decryptedFilledUsd > 0;
                  const needsRevealToClaim =
                    isRepaidLoan && !decrypted && !pos.repaymentClaimed;
                  const canClaimPayout =
                    isRepaidLoan &&
                    decrypted &&
                    !pos.repaymentClaimed &&
                    hasFilledAllocation;

                  return (
                    <tr key={pos.id} className="hover-surface">
                      <td className="py-4 pe-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink-primary">
                            {pos.facilityName}
                          </span>
                          <FacilityStateBadge state={pos.facilityState} />
                        </div>
                      </td>
                      <td className="px-4 py-4 font-mono text-xs text-ink-primary num-tabular">
                        {formatTrancheLabel(pos.trancheBps)}
                      </td>
                      <td className="px-4 py-4 text-end font-mono text-xs text-ink-primary num-tabular">
                        {decrypted &&
                        pos.decryptedCommitmentUsd !== undefined ? (
                          formatUsd(pos.decryptedCommitmentUsd)
                        ) : (
                          <span className="text-ink-muted">Private</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-end font-mono text-xs text-ink-primary num-tabular">
                        {decrypted && pos.decryptedFilledUsd !== undefined ? (
                          formatUsd(pos.decryptedFilledUsd)
                        ) : (
                          <span className="text-ink-muted">Private</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-end font-mono text-xs text-ink-primary num-tabular">
                        {decrypted && pos.decryptedRefundUsd !== undefined ? (
                          formatUsd(pos.decryptedRefundUsd)
                        ) : (
                          <span className="text-ink-muted">Private</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-end font-mono text-xs num-tabular">
                        {decrypted && pos.decryptedCouponUsd !== undefined ? (
                          <span className="text-solvency-repaid font-medium">
                            {formatUsd(pos.decryptedCouponUsd, 2)}
                          </span>
                        ) : (
                          <span className="text-ink-muted">Private</span>
                        )}
                      </td>
                      <td className="py-4 ps-4 text-end">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          {canClaimRefund ? (
                            <button
                              type="button"
                              disabled={txPending}
                              onClick={() => onClaimRefund?.(pos.id)}
                              className="press-btn hover-surface inline-flex h-8 items-center rounded-md border border-border-strong bg-bg-surface px-2.5 text-xs font-medium text-ink-primary disabled:opacity-50"
                            >
                              Claim refund
                            </button>
                          ) : null}

                          {needsRevealToClaim ? (
                            <button
                              type="button"
                              disabled={decrypting || txPending}
                              onClick={onToggleDecrypt}
                              className="press-btn hover-surface inline-flex h-8 items-center rounded-md border border-border-strong bg-bg-surface px-2.5 text-xs font-medium text-ink-primary disabled:opacity-50"
                            >
                              {decrypting ? "Checking..." : "Reveal to claim"}
                            </button>
                          ) : canClaimPayout ? (
                            <button
                              type="button"
                              disabled={txPending}
                              onClick={() => onClaimRepayment?.(pos.id)}
                              className="press-btn hover-surface inline-flex h-8 items-center rounded-md border border-border-strong bg-bg-surface px-2.5 text-xs font-medium text-ink-primary disabled:opacity-50"
                            >
                              Claim payout
                            </button>
                          ) : pos.repaymentClaimed ? (
                            <span className="text-xs font-medium text-solvency-repaid">
                              Paid
                            </span>
                          ) : null}

                          <button
                            type="button"
                            disabled={txPending}
                            onClick={() =>
                              onOpenAuditorModal(
                                pos.facilityId,
                                pos.facilityName,
                                pos.ticketId
                              )
                            }
                            className="press-btn text-xs font-medium text-ink-secondary hover-ink underline underline-offset-4 disabled:opacity-50"
                          >
                            Share with auditor
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {hiddenCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="press-btn hover-surface mt-3 w-full rounded-md py-2.5 text-center text-xs font-semibold text-accent"
            >
              Show more ({hiddenCount})
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
