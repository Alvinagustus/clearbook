"use client";

import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight, ExternalLink } from "lucide-react";
import type { Hash } from "viem";
import { AuditorInspectionPanel } from "@/components/AuditorInspectionPanel";
import { ConnectWalletModal } from "@/components/ConnectWalletModal";
import { Header } from "@/components/Header";
import { LiveJudgeWalkthrough } from "@/components/LiveJudgeWalkthrough";
import { ShieldFaucetModal } from "@/components/ShieldFaucetModal";
import { useClearBookActions } from "@/hooks/useClearBookActions";
import { useClearBookData } from "@/hooks/useClearBookData";
import { CHAIN_ID, CLEARBOOK_ADDRESS } from "@/lib/contracts/addresses";
import {
  LIVE_BROWSER_E2E_PROOFS,
  LIVE_E2E_TX_PROOFS,
  NETWORK_PARITY_ROWS,
  PROTOCOL_LIMITS,
  VERIFIED_HCU_METRICS,
} from "@/lib/proofData";
import {
  cn,
  formatNumber,
  formatUsd,
  getBscScanUrl,
  truncateHex,
} from "@/lib/utils";
import type { ProofPerspective } from "@/types/clearbook";

type ActiveProofModal = null | "wallet" | "shield";

const PERSPECTIVES: readonly {
  id: ProofPerspective;
  label: string;
}[] = [
  { id: "public", label: "Public explorer" },
  { id: "eip712", label: "Your private view" },
  { id: "auditor", label: "Auditor view" },
];

function parseViewParam(raw: string | null): ProofPerspective {
  if (raw === "private" || raw === "eip712") return "eip712";
  if (raw === "auditor") return "auditor";
  return "public";
}

function humanizeStep(step: string): string {
  const map: Record<string, string> = {
    "USDCMock.mint": "Mint test USDC",
    "USDCMock.approve": "Approve test USDC",
    "cUSDCMock.wrap": "Shield into private cUSDC",
    "cUSDCMock.setOperator": "Approve lending desk",
    createFacility: "Open loan",
    submitTicket: "Submit private offer",
    clearBook: "Close & match offers",
    drawProceeds: "Borrower withdraws funds",
    claimRefund: "Lender claims refund",
    repayFacility: "Borrower repays loan",
    claimRepayment: "Lender claims payout",
    grantTicketAuditAccess: "Share with auditor",
  };
  for (const [key, label] of Object.entries(map)) {
    if (step.startsWith(key)) return label;
  }
  return step;
}

export function ProofShell() {
  const searchParams = useSearchParams();

  const [activeView, setActiveView] = useState<ProofPerspective>(() =>
    parseViewParam(searchParams.get("view"))
  );
  const autoRun = searchParams.get("run") === "1";

  const [activeModal, setActiveModal] = useState<ActiveProofModal>(null);
  const [solvencyResult, setSolvencyResult] = useState<boolean | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [showAllTxs, setShowAllTxs] = useState(false);
  const [txRun, setTxRun] = useState<"browser-f4" | "cli-f1">("browser-f4");
  const [notice, setNotice] = useState<{
    message: string;
    txHash?: Hash;
  } | null>(null);

  const onNotice = useCallback((message: string, txHash?: Hash) => {
    setNotice({ message, txHash });
  }, []);

  const {
    facilities,
    wallet,
    setDecryptedCUsdcUsd,
    setPublicRepaid,
    refetch,
  } = useClearBookData(1);

  const actions = useClearBookActions({
    refetch,
    onNotice,
    setDecryptedCUsdcUsd,
    setPublicRepaid,
  });

  const setView = (next: ProofPerspective) => {
    setActiveView(next);
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (next === "public") params.delete("view");
    else params.set("view", next === "eip712" ? "private" : "auditor");
    params.delete("run");
    const q = params.toString();
    window.history.replaceState(null, "", q ? `/proof?${q}` : "/proof");
  };

  const facility0 = facilities.find((f) => f.id === 0) ?? facilities[0] ?? null;
  const facility1 = facilities.find((f) => f.id === 1) ?? null;

  const liveRepaidHandle =
    facility1?.repaidFlagHandle || PROTOCOL_LIMITS.facility1RepaidFlagHandle;

  const handleVerifySolvency = async () => {
    setVerifying(true);
    const result = await actions.verifyPublicSolvency(
      PROTOCOL_LIMITS.facility1SettledId,
      liveRepaidHandle
    );
    setVerifying(false);
    if (result !== null) {
      setSolvencyResult(result);
    }
    return result;
  };

  const comparisonRows = [
    {
      field: "Borrower target loan size",
      access: "Private",
      publicValue: facility0
        ? `${truncateHex(facility0.targetPrincipalHandle, 8, 6)} (hidden)`
        : "Hidden on-chain",
      privateValue: "Visible only to the borrower",
      auditorValue: "Visible if borrower shares access",
    },
    {
      field: "Borrower maximum interest rate",
      access: "Private",
      publicValue: facility0
        ? `${truncateHex(facility0.maxRateTierHandle, 8, 6)} (hidden)`
        : "Hidden on-chain",
      privateValue: "Visible only to the borrower",
      auditorValue: "Visible if borrower shares access",
    },
    {
      field: "Lender offer & accepted amounts",
      access: "Private",
      publicValue: facility1
        ? `${truncateHex(facility1.raisedPrincipalHandle, 8, 6)} (hidden)`
        : "Hidden on-chain",
      privateValue: "Visible to you after wallet sign-in",
      auditorValue: "Visible if lender shares access",
    },
    {
      field: "Available interest rates",
      access: "Public",
      publicValue: facility0
        ? facility0.yieldTranchesBps
            .map((r) => `${(r / 100).toFixed(1)}%`)
            .join(", ")
        : "6.0%, 7.5%, 9.0%, 10.5%, 12.0%",
      privateValue: "6.0%, 7.5%, 9.0%, 10.5%, 12.0%",
      auditorValue: "6.0%, 7.5%, 9.0%, 10.5%, 12.0%",
    },
    {
      field: "Loan repaid status",
      access: "Public check",
      publicValue:
        solvencyResult === true
          ? "Repaid: Yes"
          : solvencyResult === false
            ? "Repaid: No"
            : "Click verify below",
      privateValue: solvencyResult === true ? "Repaid: Yes" : "Publicly verifiable",
      auditorValue: solvencyResult === true ? "Repaid: Yes" : "Publicly verifiable",
    },
  ];

  const allTxRows =
    txRun === "browser-f4" ? LIVE_BROWSER_E2E_PROOFS : LIVE_E2E_TX_PROOFS;
  const visibleTxRows = showAllTxs ? allTxRows : allTxRows.slice(0, 5);
  const hiddenTxCount = allTxRows.length - visibleTxRows.length;

  return (
    <div className="min-h-dvh bg-bg-primary text-ink-primary">
      <Header
        wallet={wallet}
        onConnectWallet={() => setActiveModal("wallet")}
        onDisconnectWallet={actions.disconnectWallet}
        onSwitchNetwork={() => void actions.switchToTestnet()}
        onOpenShieldModal={() => setActiveModal("shield")}
      />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-page flex-col gap-12 px-5 py-8 sm:px-8 lg:px-10 lg:py-10"
      >
        {notice ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-bg-elevated px-4 py-3 text-sm text-ink-primary"
          >
            <span>{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs font-semibold text-ink-secondary hover-ink underline underline-offset-4"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* 1. VISUAL ANCHOR: 60-Second Live Verification Checklist */}
        <LiveJudgeWalkthrough
          liveRepaidHandle={liveRepaidHandle}
          onVerifySolvency={handleVerifySolvency}
          autoRun={autoRun}
        />

        {/* 2. What is Public vs. Private (URL-synced 3 tabs) */}
        <section
          aria-labelledby="visibility-heading"
          className="flex flex-col gap-5 border-t border-border-subtle pt-10"
        >
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2
                id="visibility-heading"
                className="font-serif text-[1.625rem] font-semibold text-ink-primary"
              >
                What is public vs. private
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Compare what outsiders see on BNB Chain against what you or an
                authorized auditor see with Zama FHE.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Privacy perspective"
              className="inline-flex max-w-full overflow-x-auto rounded-md bg-bg-elevated p-1"
            >
              {PERSPECTIVES.map((tab) => {
                const selected = tab.id === activeView;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setView(tab.id)}
                    className={cn(
                      "press-btn whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium sm:px-3.5",
                      selected
                        ? "bg-bg-surface text-ink-primary font-semibold"
                        : "text-ink-secondary hover-ink"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Privacy comparison table"
            className="overflow-x-auto border-y border-border-subtle"
          >
            <table className="w-full min-w-[600px] border-collapse text-start text-sm">
              <thead className="border-b border-border-subtle text-xs font-medium text-ink-muted">
                <tr>
                  <th scope="col" className="py-3 pe-4 text-start">
                    Information
                  </th>
                  <th scope="col" className="px-4 py-3 text-start">
                    Privacy
                  </th>
                  <th scope="col" className="py-3 ps-4 text-start">
                    {PERSPECTIVES.find((p) => p.id === activeView)?.label}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {comparisonRows.map((row) => {
                  const val =
                    activeView === "public"
                      ? row.publicValue
                      : activeView === "eip712"
                        ? row.privateValue
                        : row.auditorValue;
                  return (
                    <tr key={row.field} className="hover-surface">
                      <td className="py-4 pe-4 font-medium text-ink-primary">
                        {row.field}
                      </td>
                      <td className="px-4 py-4 text-xs text-ink-secondary">
                        {row.access}
                      </td>
                      <td
                        className={cn(
                          "py-4 ps-4 font-mono text-xs",
                          val.startsWith("Repaid: Yes")
                            ? "font-semibold text-solvency-repaid"
                            : "text-ink-secondary"
                        )}
                      >
                        {val}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {activeView === "auditor" ? (
            <AuditorInspectionPanel
              facilities={facilities}
              wallet={wallet}
              decryptAsFacilityAuditor={actions.decryptAsFacilityAuditor}
              decryptAsTicketAuditor={actions.decryptAsTicketAuditor}
              onConnectWallet={() => setActiveModal("wallet")}
              onSwitchToTestnet={() => void actions.switchToTestnet()}
            />
          ) : null}
        </section>

        {/* 3. Completed Loan Proof */}
        <section
          aria-labelledby="completed-loan-heading"
          className="flex flex-col gap-5 border-t border-border-subtle pt-10"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2
                id="completed-loan-heading"
                className="font-serif text-[1.625rem] font-semibold text-ink-primary"
              >
                Completed loan proof
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Every step from funding to repayment is recorded on BNB Chain
                and verified via the Zama Relayer while keeping dollar amounts
                private.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={verifying}
                onClick={() => void handleVerifySolvency()}
                className="press-btn hover-surface inline-flex h-9 items-center rounded-md border border-border-strong bg-bg-surface px-4 text-xs font-semibold text-ink-primary disabled:opacity-50"
              >
                {verifying
                  ? "Verifying..."
                  : solvencyResult === true
                    ? "Verified: Repaid"
                    : "Verify repayment live"}
              </button>

              <a
                href={getBscScanUrl("address", CLEARBOOK_ADDRESS, CHAIN_ID)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent underline underline-offset-4"
              >
                <span>View contract</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Toggle between Browser Full-Lifecycle Loan and Seed Loan */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTxRun("browser-f4");
                setShowAllTxs(false);
              }}
              className={cn(
                "press-btn rounded-md px-3 py-1.5 text-xs font-medium",
                txRun === "browser-f4"
                  ? "bg-bg-elevated text-accent font-semibold"
                  : "text-ink-secondary hover-ink"
              )}
            >
              Browser E2E Loan (12 txs)
            </button>
            <button
              type="button"
              onClick={() => {
                setTxRun("cli-f1");
                setShowAllTxs(false);
              }}
              className={cn(
                "press-btn rounded-md px-3 py-1.5 text-xs font-medium",
                txRun === "cli-f1"
                  ? "bg-bg-elevated text-accent font-semibold"
                  : "text-ink-secondary hover-ink"
              )}
            >
              Meridian Treasury Loan (12 txs)
            </button>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Completed loan transactions"
            className="overflow-x-auto border-y border-border-subtle"
          >
            <table className="w-full min-w-[540px] border-collapse text-start text-sm">
              <thead className="border-b border-border-subtle text-xs font-medium text-ink-muted">
                <tr>
                  <th scope="col" className="py-3 pe-4 text-start">
                    Step
                  </th>
                  <th scope="col" className="py-3 ps-4 text-end">
                    Blockchain record
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {visibleTxRows.map((row) => (
                  <tr key={row.txHash} className="hover-surface">
                    <td className="py-3.5 pe-4 font-medium text-ink-primary">
                      {humanizeStep(row.step)}
                    </td>
                    <td className="py-3.5 ps-4 text-end font-mono text-xs num-tabular">
                      <a
                        href={getBscScanUrl("tx", row.txHash, CHAIN_ID)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-accent underline underline-offset-4"
                      >
                        <span>{truncateHex(row.txHash, 12, 8)}</span>
                        <ExternalLink
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hiddenTxCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowAllTxs(true)}
              className="press-btn hover-surface w-full rounded-md py-2.5 text-center text-xs font-semibold text-accent"
            >
              Show more ({hiddenTxCount})
            </button>
          ) : null}
        </section>

        {/* 4. Collapsible Technical Details (hidden by default so everyday users stay uncluttered) */}
        <details className="border-t border-border-subtle pt-8">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-ink-secondary hover-ink">
            <span>Technical &amp; security specifications</span>
            <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </summary>

          <div className="mt-6 flex flex-col gap-8">
            {/* Safety limits */}
            <dl className="grid grid-cols-2 gap-6 border-y border-border-subtle py-5 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-ink-muted">Max loan size</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                  {formatUsd(PROTOCOL_LIMITS.maxFacilityPrincipalUsd)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Max single offer</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                  {formatUsd(PROTOCOL_LIMITS.maxTicketUsd)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Max interest rate</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                  20.0%
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Contract size</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-ink-primary num-tabular">
                  {formatNumber(PROTOCOL_LIMITS.runtimeBytecodeBytes)} B
                </dd>
              </div>
            </dl>

            {/* Measured compute budget */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {VERIFIED_HCU_METRICS.slice(0, 2).map((metric) => (
                <div
                  key={metric.id}
                  className="border-b border-border-subtle pb-4"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-ink-primary">
                      {metric.label}
                    </span>
                    <span className="font-mono text-sm font-semibold text-ink-primary num-tabular">
                      {metric.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-muted num-tabular">
                    {formatNumber(metric.used)} / {formatNumber(metric.limit)}
                  </p>
                </div>
              ))}
            </div>

            {/* Testnet to Mainnet readiness */}
            <div className="overflow-x-auto border-y border-border-subtle">
              <table className="w-full min-w-[540px] border-collapse text-start text-xs">
                <thead className="border-b border-border-subtle text-ink-muted">
                  <tr>
                    <th scope="col" className="py-2.5 pe-4 text-start">
                      Setting
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-start">
                      BSC Testnet
                    </th>
                    <th scope="col" className="py-2.5 ps-4 text-start">
                      BSC Mainnet
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {NETWORK_PARITY_ROWS.map((row) => (
                    <tr key={row.attribute}>
                      <td className="py-3 pe-4 font-medium text-ink-primary">
                        {row.attribute}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-secondary">
                        {row.testnet}
                      </td>
                      <td className="py-3 ps-4 font-mono text-ink-secondary">
                        {row.mainnet}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </details>
      </main>

      <ConnectWalletModal
        open={activeModal === "wallet"}
        connected={wallet.connected}
        connectors={actions.connectors}
        onClose={() => setActiveModal(null)}
        onSelectConnector={(connector, onErr) => {
          actions.connectWithConnector(connector, onErr);
        }}
      />

      <ShieldFaucetModal
        open={activeModal === "shield"}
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
    </div>
  );
}
