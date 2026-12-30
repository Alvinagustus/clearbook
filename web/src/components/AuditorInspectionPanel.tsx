"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import type {
  AuditedFacilityValues,
  AuditedTicketValues,
} from "@/hooks/useClearBookActions";
import { CHAIN_ID } from "@/lib/contracts/addresses";
import { cn, formatUsd, getBscScanUrl, truncateHex } from "@/lib/utils";
import type { FacilitySummary, WalletSummary } from "@/types/clearbook";

interface AuditorInspectionPanelProps {
  facilities: readonly FacilitySummary[];
  wallet: WalletSummary;
  decryptAsFacilityAuditor: (
    facility: FacilitySummary
  ) => Promise<AuditedFacilityValues>;
  decryptAsTicketAuditor: (
    facilityId: number,
    ticketId: number,
    isCleared: boolean
  ) => Promise<AuditedTicketValues>;
  onConnectWallet: () => void;
  onSwitchToTestnet: () => void;
}

function formatAuditUsd(value: number | null, emptyLabel: string): string {
  if (value === null) return emptyLabel;
  return formatUsd(value, value % 1 === 0 ? 0 : 2);
}

export function AuditorInspectionPanel({
  facilities,
  wallet,
  decryptAsFacilityAuditor,
  decryptAsTicketAuditor,
  onConnectWallet,
  onSwitchToTestnet,
}: AuditorInspectionPanelProps) {
  const [selectedAuditFacilityId, setSelectedAuditFacilityId] = useState<
    number | null
  >(null);
  const [auditScope, setAuditScope] = useState<"facility" | "ticket">(
    "facility"
  );
  const [auditTicketId, setAuditTicketId] = useState<number>(0);
  const [auditPending, setAuditPending] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditedFacility, setAuditedFacility] =
    useState<AuditedFacilityValues | null>(null);
  const [auditedTicket, setAuditedTicket] =
    useState<AuditedTicketValues | null>(null);
  const auditRequestRef = useRef(0);

  const selectedFacility =
    facilities.find((f) => f.id === selectedAuditFacilityId) ??
    facilities[0] ??
    null;
  const activeFacilityId = selectedFacility?.id ?? null;
  const walletOnWrongChain =
    wallet.connected && wallet.chainId !== wallet.expectedChainId;

  const clearAuditState = useCallback(() => {
    auditRequestRef.current += 1;
    setAuditedFacility(null);
    setAuditedTicket(null);
    setAuditError(null);
    setAuditPending(false);
  }, []);

  useEffect(() => {
    clearAuditState();
  }, [
    wallet.address,
    wallet.chainId,
    activeFacilityId,
    auditScope,
    auditTicketId,
    clearAuditState,
  ]);

  const handleAuditDecrypt = async () => {
    if (!selectedFacility || auditPending) return;
    if (auditScope === "ticket" && selectedFacility.ticketCount === 0) return;

    const isCleared =
      selectedFacility.state !== "OPEN" &&
      selectedFacility.state !== "CANCELLED";
    const requestId = ++auditRequestRef.current;

    setAuditPending(true);
    setAuditError(null);
    setAuditedFacility(null);
    setAuditedTicket(null);

    try {
      if (auditScope === "facility") {
        const result = await decryptAsFacilityAuditor(selectedFacility);
        if (auditRequestRef.current === requestId) {
          setAuditedFacility(result);
        }
      } else {
        const result = await decryptAsTicketAuditor(
          selectedFacility.id,
          auditTicketId,
          isCleared
        );
        if (auditRequestRef.current === requestId) {
          setAuditedTicket(result);
        }
      }
    } catch (err) {
      if (auditRequestRef.current === requestId) {
        const message =
          err instanceof Error
            ? err.message
            : "Could not decrypt these figures. Verify your wallet has auditor access.";
        setAuditError(message);
      }
    } finally {
      if (auditRequestRef.current === requestId) {
        setAuditPending(false);
      }
    }
  };

  return (
    <div
      aria-labelledby="auditor-inspection-heading"
      className="mt-2 flex flex-col gap-5 rounded-lg bg-bg-elevated p-5 sm:p-6"
    >
      <div>
        <h3
          id="auditor-inspection-heading"
          className="font-serif text-xl font-semibold text-ink-primary"
        >
          Auditor inspection
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          Select a loan or lender offer and sign in your wallet to decrypt
          figures shared via Share with auditor.
        </p>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end">
        <div className="min-w-0 flex-1 md:min-w-[220px]">
          <label
            htmlFor="auditor-loan-select"
            className="block text-xs font-medium text-ink-secondary"
          >
            Loan
          </label>
          <select
            id="auditor-loan-select"
            value={activeFacilityId ?? ""}
            disabled={facilities.length === 0}
            onChange={(event) => {
              setSelectedAuditFacilityId(Number(event.target.value));
              setAuditTicketId(0);
            }}
            className="mt-1.5 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 text-sm text-ink-primary outline-none focus:border-accent disabled:opacity-60"
          >
            {facilities.length === 0 ? (
              <option value="">No loans available</option>
            ) : (
              facilities.map((facility) => (
                <option key={facility.id} value={facility.id}>
                  Loan #{facility.id}: {facility.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="shrink-0">
          <span className="block text-xs font-medium text-ink-secondary">
            Scope
          </span>
          <div
            role="group"
            aria-label="Auditor inspection scope"
            className="mt-1.5 inline-flex max-w-full overflow-x-auto rounded-md bg-bg-surface p-1"
          >
            <button
              type="button"
              aria-pressed={auditScope === "facility"}
              onClick={() => setAuditScope("facility")}
              className={cn(
                "press-btn whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium",
                auditScope === "facility"
                  ? "bg-bg-elevated font-semibold text-ink-primary"
                  : "text-ink-secondary hover-ink"
              )}
            >
              Loan totals (borrower)
            </button>
            <button
              type="button"
              aria-pressed={auditScope === "ticket"}
              onClick={() => setAuditScope("ticket")}
              className={cn(
                "press-btn whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium",
                auditScope === "ticket"
                  ? "bg-bg-elevated font-semibold text-ink-primary"
                  : "text-ink-secondary hover-ink"
              )}
            >
              Lender offer
            </button>
          </div>
        </div>

        {auditScope === "ticket" &&
        selectedFacility &&
        selectedFacility.ticketCount > 0 ? (
          <div className="shrink-0 md:w-36">
            <label
              htmlFor="auditor-offer-select"
              className="block text-xs font-medium text-ink-secondary"
            >
              Offer
            </label>
            <select
              id="auditor-offer-select"
              value={auditTicketId}
              onChange={(event) => setAuditTicketId(Number(event.target.value))}
              className="mt-1.5 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 text-sm text-ink-primary outline-none focus:border-accent"
            >
              {Array.from(
                { length: selectedFacility.ticketCount },
                (_, idx) => (
                  <option key={idx} value={idx}>
                    Offer #{idx}
                  </option>
                )
              )}
            </select>
          </div>
        ) : null}

        <div className="shrink-0">
          {!wallet.connected ? (
            <button
              type="button"
              onClick={onConnectWallet}
              className="press-btn hover-accent inline-flex h-10 w-full items-center justify-center whitespace-nowrap rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink md:w-auto"
            >
              Connect auditor wallet
            </button>
          ) : walletOnWrongChain ? (
            <button
              type="button"
              onClick={onSwitchToTestnet}
              className="press-btn hover-accent inline-flex h-10 w-full items-center justify-center whitespace-nowrap rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink md:w-auto"
            >
              Switch to BSC Testnet
            </button>
          ) : (
            <button
              type="button"
              disabled={
                auditPending ||
                !selectedFacility ||
                (auditScope === "ticket" && selectedFacility.ticketCount === 0)
              }
              onClick={() => void handleAuditDecrypt()}
              className="press-btn hover-accent inline-flex h-10 w-full items-center justify-center whitespace-nowrap rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
            >
              {auditPending ? "Decrypting..." : "Decrypt as auditor"}
            </button>
          )}
        </div>
      </div>

      {auditScope === "ticket" &&
      selectedFacility &&
      selectedFacility.ticketCount === 0 ? (
        <p className="text-xs text-ink-secondary">
          No lender offers have been submitted for this loan yet.
        </p>
      ) : null}

      {auditError ? (
        <p
          role="alert"
          className="rounded-md bg-status-danger-soft px-4 py-3 text-sm text-status-danger"
        >
          {auditError}
        </p>
      ) : null}

      {auditedFacility && auditScope === "facility" ? (
        <div className="flex flex-col gap-4 border-t border-border-subtle pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink-primary">
              Decrypted loan totals
              {selectedFacility ? ` (Loan #${selectedFacility.id})` : ""}
            </p>
            <button
              type="button"
              onClick={clearAuditState}
              className="text-xs font-semibold text-ink-secondary hover-ink underline underline-offset-4"
            >
              Hide numbers
            </button>
          </div>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-ink-muted">Target loan size</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                {formatAuditUsd(
                  auditedFacility.targetPrincipalUsd,
                  "Not set yet"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Max interest rate</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                {auditedFacility.maxRatePct === null
                  ? "Not set yet"
                  : `${auditedFacility.maxRatePct.toFixed(2)}%`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Total borrowed</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                {formatAuditUsd(auditedFacility.raisedUsd, "Pending match")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Total interest</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                {formatAuditUsd(auditedFacility.interestUsd, "Pending match")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Total repayment</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                {formatAuditUsd(auditedFacility.repaymentUsd, "Pending match")}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}

      {auditedTicket && auditScope === "ticket" ? (
        <div className="flex flex-col gap-4 border-t border-border-subtle pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink-primary">
              Decrypted offer #{auditTicketId}
              {selectedFacility?.yieldTranchesBps[auditedTicket.tierIndex]
                ? ` (${(
                    selectedFacility.yieldTranchesBps[auditedTicket.tierIndex] /
                    100
                  ).toFixed(1)}% rate tier)`
                : ""}
            </p>
            <button
              type="button"
              onClick={clearAuditState}
              className="text-xs font-semibold text-ink-secondary hover-ink underline underline-offset-4"
            >
              Hide numbers
            </button>
          </div>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-ink-muted">Lender</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-ink-primary">
                <a
                  href={getBscScanUrl(
                    "address",
                    auditedTicket.lender,
                    CHAIN_ID
                  )}
                  target="_blank"
                  rel="noreferrer"
                  title={auditedTicket.lender}
                  className="inline-flex items-center gap-1 text-accent underline underline-offset-4"
                >
                  <span>{truncateHex(auditedTicket.lender, 6, 4)}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Offered</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                {formatAuditUsd(auditedTicket.committedUsd, "Not available")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Accepted</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                {formatAuditUsd(auditedTicket.filledUsd, "Pending match")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Refund</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                {formatAuditUsd(auditedTicket.refundedUsd, "Pending match")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Payout claimed</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-ink-primary">
                {auditedTicket.repaymentClaimed === null
                  ? "Pending match"
                  : auditedTicket.repaymentClaimed
                    ? "Yes"
                    : "No"}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
    </div>
  );
}
