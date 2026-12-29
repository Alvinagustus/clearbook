"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, ExternalLink } from "lucide-react";
import { formatUnits, type Hash } from "viem";
import { AuditorModal } from "@/components/AuditorModal";
import { ConnectWalletModal } from "@/components/ConnectWalletModal";
import { CreateFacilityModal } from "@/components/CreateFacilityModal";
import { Header } from "@/components/Header";
import { useClearBookFhe } from "@/components/Providers";
import { ShieldFaucetModal } from "@/components/ShieldFaucetModal";
import {
  DeskLayoutSkeleton,
  DisconnectedNotice,
  EmptyState,
} from "@/components/StateViews";
import { FacilityStateBadge } from "@/components/StatusBadge";
import { useClearBookActions } from "@/hooks/useClearBookActions";
import { useClearBookData } from "@/hooks/useClearBookData";
import { CHAIN_ID } from "@/lib/contracts/addresses";
import { TOKEN_DECIMALS } from "@/lib/proofData";
import { cn, formatDateUtc, formatUsd, getBscScanUrl } from "@/lib/utils";

type ActiveBorrowModal =
  | null
  | { kind: "wallet" }
  | { kind: "shield" }
  | { kind: "create" }
  | { kind: "auditor"; id: number; name: string };

interface RevealedTotals {
  raisedUsd: number;
  interestUsd: number;
  repaymentRaw: bigint;
  repaymentExact: string;
}

const INITIAL_VISIBLE_LOANS = 5;

function parseLoanParam(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * Route 3 (/borrow): Dedicated Borrower workspace.
 * Create loans, match offers, reveal totals, withdraw funds, repay loans, and share with auditors.
 */
export function BorrowShell() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlLoanId = parseLoanParam(searchParams.get("loan"));

  const [selectedLoanId, setSelectedLoanId] = useState<number | null>(
    urlLoanId
  );
  const [showAllLoans, setShowAllLoans] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveBorrowModal>(null);
  const [revealedTotals, setRevealedTotals] = useState<
    Record<number, RevealedTotals>
  >({});
  const [repayInput, setRepayInput] = useState("");
  const [statusNotice, setStatusNotice] = useState<{
    message: string;
    txHash?: Hash;
  } | null>(null);

  const { fheError, retryFhe, fheStatus } = useClearBookFhe();

  const {
    facilities,
    wallet,
    setDecryptedCUsdcUsd,
    setPublicRepaid,
    uiState,
    refetch,
  } = useClearBookData(selectedLoanId);

  const myLoans = useMemo(() => {
    if (!wallet.address) return [];
    const addr = wallet.address.toLowerCase();
    return facilities.filter((f) => f.issuerAddress.toLowerCase() === addr);
  }, [facilities, wallet.address]);

  useEffect(() => {
    if (urlLoanId !== null && myLoans.some((l) => l.id === urlLoanId)) {
      setSelectedLoanId(urlLoanId);
      return;
    }
    if (myLoans.length > 0 && !myLoans.some((l) => l.id === selectedLoanId)) {
      setSelectedLoanId(myLoans[0].id);
    }
  }, [myLoans, selectedLoanId, urlLoanId]);

  useEffect(() => {
    setRevealedTotals({});
    setRepayInput("");
  }, [wallet.address]);

  const selectedLoan =
    myLoans.find((l) => l.id === selectedLoanId) ?? myLoans[0] ?? null;

  useEffect(() => {
    if (!selectedLoan) {
      setRepayInput("");
      return;
    }
    const existing = revealedTotals[selectedLoan.id];
    setRepayInput(existing ? existing.repaymentExact : "");
  }, [selectedLoan, revealedTotals]);

  const selectLoan = (id: number) => {
    setSelectedLoanId(id);
    router.replace(`/borrow?loan=${id}`, { scroll: false });
  };

  const announce = useCallback((message: string, txHash?: Hash) => {
    setStatusNotice({ message, txHash });
    const live = document.getElementById("clearbook-live-region");
    if (live) live.textContent = message;
  }, []);

  const actions = useClearBookActions({
    refetch,
    onNotice: announce,
    setDecryptedCUsdcUsd,
    setPublicRepaid,
  });

  const isWrongChain =
    wallet.connected &&
    wallet.chainId !== undefined &&
    wallet.chainId !== wallet.expectedChainId;

  const visibleLoans = showAllLoans
    ? myLoans
    : myLoans.slice(0, INITIAL_VISIBLE_LOANS);
  const hiddenCount = myLoans.length - visibleLoans.length;

  const activeTotals = selectedLoan ? revealedTotals[selectedLoan.id] : null;
  const hasLoanPrimaryAction =
    Boolean(selectedLoan) &&
    (selectedLoan?.state === "OPEN" ||
      selectedLoan?.state === "CLEARED" ||
      selectedLoan?.state === "DRAWN");

  const handleRevealTotals = async () => {
    if (!selectedLoan) return;
    const res = await actions.decryptIssuerTotals(selectedLoan);
    if (!res) return;
    const exactStr = formatUnits(res.totalRepaymentOwedRaw, TOKEN_DECIMALS);
    setRevealedTotals((prev) => ({
      ...prev,
      [selectedLoan.id]: {
        raisedUsd: res.totalRaisedUsd,
        interestUsd: res.totalInterestUsd,
        repaymentRaw: res.totalRepaymentOwedRaw,
        repaymentExact: exactStr,
      },
    }));
    setRepayInput(exactStr);
    announce(
      `Loan totals revealed: ${formatUsd(res.totalRaisedUsd, 2)} borrowed, ${formatUsd(res.totalInterestUsd, 2)} interest. Exact repayment (${exactStr} cUSDC) filled in.`
    );
  };

  const handleRepay = () => {
    if (!selectedLoan) return;
    const cleaned = repayInput.trim().replace(/,/g, "");
    if (!cleaned) {
      announce("Click Reveal loan totals first to fill the exact amount.");
      return;
    }
    const payload =
      activeTotals && cleaned === activeTotals.repaymentExact
        ? activeTotals.repaymentRaw
        : cleaned;
    void actions.repayFacility(selectedLoan.id, payload);
  };

  return (
    <div className="min-h-dvh bg-bg-primary text-ink-primary">
      <Header
        wallet={wallet}
        onConnectWallet={() => setActiveModal({ kind: "wallet" })}
        onDisconnectWallet={actions.disconnectWallet}
        onSwitchNetwork={() => void actions.switchToTestnet()}
        onOpenShieldModal={() => setActiveModal({ kind: "shield" })}
      />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-page flex-col gap-10 px-5 py-8 sm:px-8 lg:px-10 lg:py-10"
      >
        {/* Clean Page Header */}
        <section className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h1 className="font-serif text-[2rem] font-semibold leading-tight tracking-[-0.02em] text-ink-primary sm:text-[2.25rem]">
              Borrow
            </h1>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-secondary">
              Raise a corporate loan on BNB Chain with a private target size and
              private maximum interest rate powered by Zama FHE.
            </p>
          </div>

          <button
            type="button"
            disabled={isWrongChain || actions.txPending}
            onClick={() => {
              if (!wallet.connected) {
                setActiveModal({ kind: "wallet" });
                return;
              }
              setActiveModal({ kind: "create" });
            }}
            className={cn(
              "press-btn inline-flex h-10 shrink-0 items-center justify-center rounded-md px-4 text-sm font-semibold disabled:opacity-50",
              hasLoanPrimaryAction
                ? "border border-border-strong bg-bg-surface text-ink-primary hover-surface"
                : "bg-accent text-accent-ink hover-accent"
            )}
          >
            Create new loan
          </button>
        </section>

        {/* Non-blocking status notice */}
        {statusNotice || fheError ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-bg-elevated px-4 py-3 text-sm text-ink-primary"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span>{statusNotice?.message || fheError}</span>
              {statusNotice?.txHash ? (
                <a
                  href={getBscScanUrl("tx", statusNotice.txHash, CHAIN_ID)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-accent underline underline-offset-4"
                >
                  <span>View transaction</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
              {fheStatus === "error" ? (
                <button
                  type="button"
                  onClick={retryFhe}
                  className="font-semibold text-accent underline underline-offset-4"
                >
                  Retry privacy engine
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-xs font-semibold text-ink-secondary hover-ink underline underline-offset-4"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {uiState === "loading" ? (
          <DeskLayoutSkeleton />
        ) : !wallet.connected ? (
          <DisconnectedNotice
            description="Connect your wallet to create a loan, match lender offers, withdraw funds, or repay an active loan."
            onConnect={() => setActiveModal({ kind: "wallet" })}
          />
        ) : myLoans.length === 0 ? (
          <EmptyState
            title="No loans created yet"
            description="Create your first corporate loan with a hidden target size and maximum interest rate."
            actionLabel="Create new loan"
            onAction={() => setActiveModal({ kind: "create" })}
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            {/* Left column: Borrower's own loans */}
            <aside className="flex min-w-0 flex-col gap-3 lg:col-span-4">
              <h2 className="font-sans text-lg font-semibold text-ink-primary">
                My loans
              </h2>
              <div className="divide-y divide-border-subtle border-t border-border-subtle">
                {visibleLoans.map((loan) => {
                  const isSelected = loan.id === selectedLoan?.id;
                  return (
                    <button
                      key={loan.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => selectLoan(loan.id)}
                      className={cn(
                        "press-btn flex w-full items-center justify-between gap-3 px-3 py-4 text-start",
                        isSelected
                          ? "bg-bg-elevated"
                          : "bg-transparent hover-surface"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-ink-primary">
                            {loan.name}
                          </span>
                          <FacilityStateBadge state={loan.state} />
                        </div>
                        <p className="mt-1 text-xs text-ink-secondary num-tabular">
                          {loan.tenorDays} days
                        </p>
                      </div>
                      <ChevronRight
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isSelected ? "text-accent" : "text-ink-muted"
                        )}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
                {hiddenCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllLoans(true)}
                    className="press-btn hover-surface w-full py-3 text-center text-xs font-semibold text-accent"
                  >
                    Show more ({hiddenCount})
                  </button>
                ) : null}
              </div>
            </aside>

            {/* Right column: Selected borrower loan management */}
            {selectedLoan ? (
              <section className="surface-card flex min-w-0 flex-col gap-7 p-6 sm:p-8 lg:col-span-8">
                <header className="flex flex-col gap-5 border-b border-border-subtle pb-6">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif text-[1.625rem] font-semibold leading-tight text-ink-primary sm:text-[1.75rem]">
                      {selectedLoan.name}
                    </h2>
                    <FacilityStateBadge state={selectedLoan.state} />
                  </div>

                  <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                    <div>
                      <dt className="text-xs font-medium text-ink-muted">
                        Duration
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-ink-primary num-tabular">
                        {selectedLoan.tenorDays} days
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-ink-muted">
                        Due date
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-ink-primary num-tabular">
                        {formatDateUtc(selectedLoan.maturityTimestamp)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-ink-muted">
                        Interest rates
                      </dt>
                      <dd className="mt-1 font-mono text-xs font-medium text-ink-primary num-tabular">
                        {selectedLoan.yieldTranchesBps
                          .map((r) => `${(r / 100).toFixed(1)}%`)
                          .join(" / ")}
                      </dd>
                    </div>
                  </dl>
                </header>

                {/* Private totals summary (only relevant after offers are matched) */}
                {selectedLoan.state !== "OPEN" &&
                selectedLoan.state !== "CANCELLED" ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink-primary">
                        Loan totals
                      </h3>
                      <button
                        type="button"
                        disabled={actions.txPending || isWrongChain}
                        onClick={() => void handleRevealTotals()}
                        className="press-btn text-xs font-semibold text-accent underline underline-offset-4 disabled:opacity-50"
                      >
                        {activeTotals
                          ? "Refresh totals"
                          : "Reveal loan totals"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-md bg-bg-elevated px-4 py-3">
                        <span className="text-xs text-ink-muted">Borrowed</span>
                        <p className="mt-1 font-mono text-sm font-semibold text-ink-primary num-tabular">
                          {activeTotals
                            ? formatUsd(activeTotals.raisedUsd, 2)
                            : "Private"}
                        </p>
                      </div>
                      <div className="rounded-md bg-bg-elevated px-4 py-3">
                        <span className="text-xs text-ink-muted">Interest</span>
                        <p className="mt-1 font-mono text-sm font-semibold text-ink-primary num-tabular">
                          {activeTotals
                            ? formatUsd(activeTotals.interestUsd, 2)
                            : "Private"}
                        </p>
                      </div>
                      <div className="rounded-md bg-bg-elevated px-4 py-3">
                        <span className="text-xs text-ink-muted">
                          Exact repayment
                        </span>
                        <p className="mt-1 font-mono text-sm font-semibold text-ink-primary num-tabular">
                          {activeTotals
                            ? `${activeTotals.repaymentExact} cUSDC`
                            : "Private"}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Lifecycle-Specific Primary Action */}
                {selectedLoan.state === "OPEN" ? (
                  <div className="flex flex-col gap-4">
                    <p className="text-sm text-ink-secondary">
                      When lenders have submitted offers, close the loan to
                      match the lowest interest rates automatically on-chain.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={
                          actions.txPending ||
                          isWrongChain ||
                          selectedLoan.ticketCount === 0
                        }
                        onClick={() => void actions.clearBook(selectedLoan.id)}
                        className="press-btn hover-accent inline-flex h-11 items-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {actions.txPending && actions.activeStepLabel
                          ? actions.activeStepLabel
                          : "Close & match offers"}
                      </button>

                      <button
                        type="button"
                        disabled={actions.txPending || isWrongChain}
                        onClick={() =>
                          void actions.cancelFacility(selectedLoan.id)
                        }
                        className="press-btn inline-flex h-11 items-center rounded-md px-4 text-sm font-medium text-status-danger hover:bg-status-danger-soft disabled:opacity-50"
                      >
                        Cancel loan
                      </button>
                    </div>
                  </div>
                ) : selectedLoan.state === "CLEARED" ? (
                  <div className="flex flex-col gap-4">
                    <p className="text-sm text-ink-secondary">
                      Offers are matched. Withdraw your borrowed cUSDC to your
                      wallet.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={actions.txPending || isWrongChain}
                        onClick={() =>
                          void actions.drawProceeds(selectedLoan.id)
                        }
                        className="press-btn hover-accent inline-flex h-11 items-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink disabled:opacity-50"
                      >
                        {actions.txPending && actions.activeStepLabel
                          ? actions.activeStepLabel
                          : "Withdraw funds"}
                      </button>
                    </div>
                  </div>
                ) : selectedLoan.state === "DRAWN" ? (
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <label
                        htmlFor="borrow-repay-input"
                        className="text-sm font-semibold text-ink-primary"
                      >
                        Repay loan (exact cUSDC)
                      </label>
                      <button
                        type="button"
                        onClick={() => setActiveModal({ kind: "shield" })}
                        className="text-xs font-medium text-accent underline underline-offset-4"
                      >
                        Need more cUSDC? Get test USDC
                      </button>
                    </div>

                    <input
                      id="borrow-repay-input"
                      type="text"
                      inputMode="decimal"
                      value={repayInput}
                      onChange={(e) => setRepayInput(e.target.value)}
                      placeholder="Click Reveal loan totals to auto-fill"
                      className="h-12 w-full rounded-md border border-border-strong bg-bg-surface px-4 font-mono text-base font-semibold text-ink-primary num-tabular outline-none focus:border-accent"
                    />

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={
                          actions.txPending ||
                          isWrongChain ||
                          !repayInput.trim()
                        }
                        onClick={handleRepay}
                        className="press-btn hover-accent inline-flex h-11 items-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {actions.txPending && actions.activeStepLabel
                          ? actions.activeStepLabel
                          : "Repay loan"}
                      </button>

                      {selectedLoan.repaidFlagHandle ? (
                        <button
                          type="button"
                          disabled={actions.txPending}
                          onClick={() =>
                            void actions.verifyPublicSolvency(
                              selectedLoan.id,
                              selectedLoan.repaidFlagHandle!
                            )
                          }
                          className="press-btn hover-surface inline-flex h-11 items-center rounded-md border border-border-strong bg-bg-surface px-4 text-sm font-medium text-ink-primary disabled:opacity-50"
                        >
                          Verify repayment
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : selectedLoan.state === "REPAID" ? (
                  <p className="text-sm font-medium text-solvency-repaid">
                    Loan repaid and verified on BNB Chain via Zama Relayer.
                  </p>
                ) : (
                  <p className="text-sm text-ink-secondary">
                    This loan was cancelled. Lenders can claim their full refund
                    on the Lend page.
                  </p>
                )}

                {/* Secondary Auditor Sharing */}
                <div className="border-t border-border-subtle pt-4">
                  <button
                    type="button"
                    disabled={actions.txPending || isWrongChain}
                    onClick={() =>
                      setActiveModal({
                        kind: "auditor",
                        id: selectedLoan.id,
                        name: selectedLoan.name,
                      })
                    }
                    className="text-xs font-medium text-ink-secondary hover-ink underline underline-offset-4 disabled:opacity-50"
                  >
                    Share this loan with an auditor
                  </button>
                </div>
              </section>
            ) : null}
          </div>
        )}
      </main>

      <ConnectWalletModal
        open={activeModal?.kind === "wallet"}
        connected={wallet.connected}
        connectors={actions.connectors}
        onClose={() => setActiveModal(null)}
        onSelectConnector={(connector, onErr) => {
          actions.connectWithConnector(connector, onErr);
        }}
      />

      <ShieldFaucetModal
        open={activeModal?.kind === "shield"}
        onClose={() => setActiveModal(null)}
        wallet={wallet}
        txPending={actions.txPending}
        stepLabel={actions.activeStepLabel}
        onMintTestToken={(amt) => void actions.mintUsdc(amt)}
        onMintAndShield={(amt) => {
          void actions.shieldUsdc(amt, true).then((ok) => {
            if (ok) setActiveModal(null);
          });
        }}
        onShieldSubmit={(amt) => {
          void actions.shieldUsdc(amt, false).then((ok) => {
            if (ok) setActiveModal(null);
          });
        }}
      />

      <CreateFacilityModal
        open={activeModal?.kind === "create"}
        txPending={actions.txPending}
        stepLabel={actions.activeStepLabel}
        onClose={() => setActiveModal(null)}
        onCreate={(input) => {
          void actions.createFacility(input).then((ok) => {
            if (ok) setActiveModal(null);
          });
        }}
      />

      <AuditorModal
        open={activeModal?.kind === "auditor"}
        facilityId={activeModal?.kind === "auditor" ? activeModal.id : null}
        facilityName={activeModal?.kind === "auditor" ? activeModal.name : ""}
        txPending={actions.txPending}
        onClose={() => setActiveModal(null)}
        onGrantAccess={(facilityId, auditorAddress) => {
          void actions
            .grantAuditAccess(facilityId, auditorAddress, true)
            .then((ok) => {
              if (ok) setActiveModal(null);
            });
        }}
      />
    </div>
  );
}
