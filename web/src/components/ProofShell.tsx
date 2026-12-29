"use client";

import { useCallback, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  KeyRound,
  Lock,
  ShieldCheck,
} from "lucide-react";
import type { Hash } from "viem";
import { ConnectWalletModal } from "@/components/ConnectWalletModal";
import { CopyValue } from "@/components/CopyValue";
import { Header } from "@/components/Header";
import { LiveJudgeWalkthrough } from "@/components/LiveJudgeWalkthrough";
import { ShieldFaucetModal } from "@/components/ShieldFaucetModal";
import { SolvencyBadge } from "@/components/StatusBadge";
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
import type { ProofFieldRow, ProofPerspective } from "@/types/clearbook";

const PERSPECTIVES: readonly {
  id: ProofPerspective;
  label: string;
  description: string;
  Icon: typeof Lock;
}[] = [
  {
    id: "public",
    label: "Public BscScan View",
    description:
      "Unauthenticated chain observers see bytes32 ciphertext handles, public yield tranche tiers, and the 1-bit maturity solvency flag.",
    Icon: Lock,
  },
  {
    id: "eip712",
    label: "Local EIP-712 View",
    description:
      "Authorized lenders and issuers sign a cached EIP-712 permit to decrypt their own fills, refunds, and accrued coupons locally in browser WASM.",
    Icon: KeyRound,
  },
  {
    id: "auditor",
    label: "Auditor View",
    description:
      "Compliance auditors granted access via grantFacilityAuditAccess or grantTicketAuditAccess receive scoped read-only decryption.",
    Icon: Eye,
  },
];

export function ProofShell() {
  const [perspectiveIndex, setPerspectiveIndex] = useState(0);
  const [txProofRun, setTxProofRun] = useState<"browser-f4" | "cli-f1">(
    "browser-f4"
  );
  const [shieldModalOpen, setShieldModalOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [solvencyResult, setSolvencyResult] = useState<boolean | null>(null);
  const [verifying, setVerifying] = useState(false);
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

  const activePerspective = PERSPECTIVES[perspectiveIndex];
  const facility0 = facilities.find((f) => f.id === 0) ?? facilities[0] ?? null;
  const facility1 = facilities.find((f) => f.id === 1) ?? null;

  const liveRepaidHandle =
    facility1?.repaidFlagHandle || PROTOCOL_LIMITS.facility1RepaidFlagHandle;

  const proofRows: readonly ProofFieldRow[] = [
    {
      field: "Issuer target principal (#0)",
      solidityType: "euint64",
      publicView: facility0
        ? `${truncateHex(facility0.targetPrincipalHandle, 10, 6)} (ciphertext)`
        : "Loading live handle...",
      eip712View: "Encrypted to issuer via FHE.allow",
      auditorView: "Read-only after grantFacilityAuditAccess",
      isPublic: false,
    },
    {
      field: "Issuer max APR ceiling (#0)",
      solidityType: "euint16",
      publicView: facility0
        ? `${truncateHex(facility0.maxRateTierHandle, 10, 6)} (ciphertext)`
        : "Loading live handle...",
      eip712View: "Encrypted to issuer via FHE.allow",
      auditorView: "Read-only after grantFacilityAuditAccess",
      isPublic: false,
    },
    {
      field: "Total raised principal (#1)",
      solidityType: "euint64",
      publicView: facility1
        ? `${truncateHex(facility1.raisedPrincipalHandle, 10, 6)} (ciphertext)`
        : "Loading live handle...",
      eip712View: "Encrypted to issuer via FHE.allow",
      auditorView: "Read-only after grantFacilityAuditAccess",
      isPublic: false,
    },
    {
      field: "Total interest owed (#1)",
      solidityType: "euint64",
      publicView: facility1?.totalInterestOwedHandle
        ? `${truncateHex(facility1.totalInterestOwedHandle, 10, 6)} (ciphertext)`
        : "Loading live handle...",
      eip712View: "Encrypted to issuer via FHE.allow",
      auditorView: "Read-only after grantFacilityAuditAccess",
      isPublic: false,
    },
    {
      field: "Public yield tranches (#0)",
      solidityType: "uint16[5]",
      publicView: facility0
        ? facility0.yieldTranchesBps.map((r) => `${(r / 100).toFixed(1)}%`).join(", ")
        : "6.0%, 7.5%, 9.0%, 10.5%, 12.0%",
      eip712View: facility0
        ? facility0.yieldTranchesBps.map((r) => `${(r / 100).toFixed(1)}%`).join(", ")
        : "6.0%, 7.5%, 9.0%, 10.5%, 12.0%",
      auditorView: facility0
        ? facility0.yieldTranchesBps.map((r) => `${(r / 100).toFixed(1)}%`).join(", ")
        : "6.0%, 7.5%, 9.0%, 10.5%, 12.0%",
      isPublic: true,
    },
    {
      field: "1-bit solvency flag (#1)",
      solidityType: "ebool (publiclyDecryptable)",
      publicView:
        solvencyResult === null
          ? `${truncateHex(liveRepaidHandle, 10, 6)} (verify live)`
          : solvencyResult
            ? "true (Solvent)"
            : "false (Unpaid)",
      eip712View:
        solvencyResult === null
          ? "Click Verify live below"
          : String(solvencyResult),
      auditorView:
        solvencyResult === null
          ? "Click Verify live below"
          : String(solvencyResult),
      isPublic: true,
    },
  ];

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

  return (
    <div className="min-h-dvh bg-bg-primary text-ink-primary">
      <Header
        wallet={wallet}
        onConnectWallet={() => setWalletModalOpen(true)}
        onDisconnectWallet={actions.disconnectWallet}
        onSwitchNetwork={() => void actions.switchToTestnet()}
        onOpenShieldModal={() => setShieldModalOpen(true)}
      />

      <main id="main-content">
        {/* Full-bleed atmospheric masthead band */}
        <div className="masthead-band">
          <div className="w-full px-5 pb-10 pt-10 sm:px-8 lg:px-12 xl:px-16 lg:pb-12 lg:pt-14">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-[740px]">
                <h1 className="font-serif text-[clamp(2.6rem,4.2vw,3.85rem)] font-semibold leading-[1.03] tracking-[-0.025em] text-ink-primary">
                  Verification &amp; proof
                </h1>
                <p className="mt-4 max-w-[62ch] text-[1rem] leading-relaxed text-ink-secondary">
                  Live BSC Testnet ciphertext handles, Zama Relayer 1-bit public
                  solvency verification, measured FHEVM HCU budgets, and
                  Sourcify exact_match deployment proofs.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <a
                  href={PROTOCOL_LIMITS.sourcifyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="press-btn hover-surface inline-flex h-10 items-center gap-2 rounded-[4px] border border-border-control bg-bg-surface px-4 text-sm font-semibold text-ink-primary no-underline"
                >
                  <span>Sourcify exact_match</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <a
                  href={getBscScanUrl("address", CLEARBOOK_ADDRESS, CHAIN_ID)}
                  target="_blank"
                  rel="noreferrer"
                  className="press-btn hover-surface inline-flex h-10 items-center gap-2 rounded-[4px] border border-border-control bg-bg-surface px-4 text-sm font-semibold text-ink-primary no-underline"
                >
                  <span>BscScan Testnet</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full px-5 pb-20 sm:px-8 lg:px-12 xl:px-16">
          {notice ? (
            <div
              role="status"
              className="mt-6 flex flex-wrap items-center justify-between gap-2 border-l-2 border-brass bg-bg-inset px-4 py-3 text-sm text-ink-secondary"
            >
              <span>{notice.message}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="font-semibold text-ink-primary underline underline-offset-4"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {/* 0. 60-Second Wallet-Free Live Verification Suite */}
          <LiveJudgeWalkthrough
            liveRepaidHandle={liveRepaidHandle}
            onVerifySolvency={handleVerifySolvency}
          />

          {/* 1. Asymmetric Editorial Privacy Boundary Ledger */}
          <section
            aria-labelledby="perspective-heading"
            className="border-b border-border-subtle py-12 lg:py-16"
          >
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.34fr)_minmax(0,0.66fr)] lg:gap-12">
              {/* Left column: Heading + 3 vertical editorial role tabs with brass active bar */}
              <div className="lg:sticky lg:top-24 lg:self-start">
                <h2
                  id="perspective-heading"
                  className="font-serif text-[clamp(1.65rem,2.2vw,2.15rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink-primary"
                >
                  On-chain visibility by role
                </h2>
                <p className="mt-3 max-w-[42ch] text-[0.9375rem] leading-relaxed text-ink-secondary">
                  {activePerspective.description}
                </p>

                <div
                  role="tablist"
                  aria-label="Verification perspective"
                  className="mt-6 flex flex-col border-t border-border-subtle"
                >
                  {PERSPECTIVES.map((item, idx) => {
                    const selected = idx === perspectiveIndex;
                    const Icon = item.Icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setPerspectiveIndex(idx)}
                        className={cn(
                          "press-btn relative flex items-center gap-3 border-b border-border-subtle px-4 py-3.5 text-start text-sm font-medium transition-colors duration-150",
                          selected
                            ? "border-s-2 border-s-brass bg-bg-surface text-ink-primary font-semibold"
                            : "border-s-2 border-s-transparent text-ink-secondary hover-surface hover-ink"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            selected ? "text-brass" : "text-ink-muted"
                          )}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right column: Crisp full-height specification ledger */}
              <div
                tabIndex={0}
                role="region"
                aria-label="Contract field visibility table"
                className="overflow-x-auto border-y border-border-subtle bg-bg-surface"
              >
                <table className="w-full min-w-[620px] border-collapse text-start text-[0.9375rem]">
                  <thead className="border-b border-border-strong bg-bg-inset/70 text-[0.8125rem] font-semibold text-ink-secondary">
                    <tr>
                      <th className="px-5 py-3.5 text-start">Field</th>
                      <th className="px-4 py-3.5 text-start">Solidity type</th>
                      <th className="px-4 py-3.5 text-start">Access</th>
                      <th className="px-5 py-3.5 text-start">
                        {activePerspective.label}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {proofRows.map((row) => {
                      const activeValue =
                        activePerspective.id === "public"
                          ? row.publicView
                          : activePerspective.id === "eip712"
                            ? row.eip712View
                            : row.auditorView;
                      return (
                        <tr key={row.field} className="hover-surface">
                          <td className="px-5 py-4 font-medium text-ink-primary">
                            {row.field}
                          </td>
                          <td className="px-4 py-4 font-mono text-[0.8125rem] text-ink-secondary">
                            {row.solidityType}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-[3px] px-2.5 py-0.5 text-[0.75rem] font-semibold",
                                row.isPublic
                                  ? "bg-bg-elevated text-ink-secondary"
                                  : "bg-status-info-soft text-status-info"
                              )}
                            >
                              {row.isPublic ? "Public" : "Encrypted"}
                            </span>
                          </td>
                          <td className="px-5 py-4 font-mono text-[0.8125rem] num-tabular text-ink-primary">
                            <bdi>{activeValue}</bdi>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* 2. Split Architectural Band: 1-Bit Solvency & euint64 Bounds */}
          <section className="grid grid-cols-1 gap-10 border-b border-border-subtle py-12 lg:grid-cols-2 lg:gap-0 lg:py-16">
            {/* Left: 1-bit solvency attestation */}
            <div className="flex flex-col justify-between gap-6 lg:border-e lg:border-border-subtle lg:pe-12">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2
                    id="solvency-heading"
                    className="font-serif text-[clamp(1.65rem,2.2vw,2.15rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink-primary"
                  >
                    1-bit solvency flag (repaidFlag)
                  </h2>
                  <SolvencyBadge
                    solvency={solvencyResult === true ? "REPAID" : "PENDING"}
                  />
                </div>
                <p className="mt-3 max-w-[54ch] text-[0.9375rem] leading-relaxed text-ink-secondary">
                  After exact repayment, ClearBook marks a single ebool handle
                  publicly decryptable via FHE.makePubliclyDecryptable. Anyone
                  can verify settlement via the Zama Testnet Relayer without
                  exposing principal or coupon dollars.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-5">
                <div className="flex items-center gap-3 min-w-0">
                  <ShieldCheck
                    className="h-5 w-5 shrink-0 text-solvency-repaid"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-primary">
                      {facility1?.name ||
                        "Meridian Treasury 30D Settlement Proof (Facility #1)"}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[0.8125rem] num-tabular text-ink-muted">
                      <CopyValue
                        value={liveRepaidHandle}
                        label="repaidFlag handle"
                        head={10}
                        tail={6}
                      />
                      <span>
                        {solvencyResult === null
                          ? "| Query Zama Relayer"
                          : `| decryptPublicValues = ${String(solvencyResult)}`}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleVerifySolvency()}
                  className="press-btn hover-accent inline-flex h-10 shrink-0 items-center rounded-[4px] bg-accent px-4 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {verifying ? "Verifying..." : "Verify live via Relayer"}
                </button>
              </div>
            </div>

            {/* Right: euint64 overflow bounds (oversized numerals, zero inner mini-boxes) */}
            <div className="flex flex-col justify-between gap-6 lg:ps-12">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2
                    id="bounds-heading"
                    className="font-serif text-[clamp(1.65rem,2.2vw,2.15rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink-primary"
                  >
                    euint64 overflow bounds
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-[3px] bg-status-ok-soft px-2.5 py-0.5 text-[0.75rem] font-semibold text-status-ok">
                    <CheckCircle2
                      className="h-3.5 w-3.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    Verified On-Chain
                  </span>
                </div>
                <p className="mt-3 max-w-[54ch] text-[0.9375rem] leading-relaxed text-ink-secondary">
                  Protocol caps ensure every intermediate multiplication inside
                  synchronous clearing and O(1) scalar coupon math remains
                  bounded safely below the 64-bit unsigned integer ceiling.
                </p>
              </div>

              <dl className="grid grid-cols-2 divide-x divide-y divide-border-subtle border-y border-border-subtle sm:grid-cols-4 sm:divide-y-0">
                <div className="py-4 pe-4 sm:px-4 sm:first:ps-0">
                  <dt className="text-[0.8125rem] text-ink-muted">
                    Max principal
                  </dt>
                  <dd className="mt-1.5 font-mono text-xl font-semibold num-tabular text-ink-primary">
                    {formatUsd(PROTOCOL_LIMITS.maxFacilityPrincipalUsd)}
                  </dd>
                </div>
                <div className="py-4 ps-4 sm:px-4">
                  <dt className="text-[0.8125rem] text-ink-muted">
                    Max ticket
                  </dt>
                  <dd className="mt-1.5 font-mono text-xl font-semibold num-tabular text-ink-primary">
                    {formatUsd(PROTOCOL_LIMITS.maxTicketUsd)}
                  </dd>
                </div>
                <div className="py-4 pe-4 sm:px-4">
                  <dt className="text-[0.8125rem] text-ink-muted">Max APR</dt>
                  <dd className="mt-1.5 font-mono text-xl font-semibold num-tabular text-ink-primary">
                    20.0%
                  </dd>
                </div>
                <div className="py-4 ps-4 sm:px-4 sm:last:pe-0">
                  <dt className="text-[0.8125rem] text-ink-muted">Max tenor</dt>
                  <dd className="mt-1.5 font-mono text-xl font-semibold num-tabular text-ink-primary">
                    {PROTOCOL_LIMITS.maxTenorDays}d
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* 3. Live BSC Testnet E2E Transaction Proof Ledger */}
          <section
            aria-labelledby="tx-proof-heading"
            className="border-b border-border-subtle py-12 lg:py-16"
          >
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div>
                <h2
                  id="tx-proof-heading"
                  className="font-serif text-[clamp(1.65rem,2.2vw,2.15rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink-primary"
                >
                  Live BSC Testnet transactions
                </h2>
                <p className="mt-2 text-[0.9375rem] text-ink-secondary">
                  {txProofRun === "browser-f4"
                    ? "Facility #4 live browser E2E: 12/12 confirmed on-chain"
                    : "Facility #0 seed and Facility #1 CLI lifecycle"}{" "}
                  (Sourcify Match {PROTOCOL_LIMITS.sourcifyMatchId})
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Transaction proof run selector"
                className="inline-flex shrink-0 rounded-[4px] border border-border-subtle bg-bg-elevated p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={txProofRun === "browser-f4"}
                  onClick={() => setTxProofRun("browser-f4")}
                  className={cn(
                    "press-btn rounded-[2px] px-4 py-2 text-[0.8125rem] font-semibold transition-colors",
                    txProofRun === "browser-f4"
                      ? "border-b-2 border-brass bg-bg-surface text-ink-primary shadow-sm"
                      : "text-ink-secondary hover-ink"
                  )}
                >
                  Facility #4 (Browser E2E)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={txProofRun === "cli-f1"}
                  onClick={() => setTxProofRun("cli-f1")}
                  className={cn(
                    "press-btn rounded-[2px] px-4 py-2 text-[0.8125rem] font-semibold transition-colors",
                    txProofRun === "cli-f1"
                      ? "border-b-2 border-brass bg-bg-surface text-ink-primary shadow-sm"
                      : "text-ink-secondary hover-ink"
                  )}
                >
                  Facility #0 &amp; #1 (Seed)
                </button>
              </div>
            </div>

            {/* Oversized 4-metric architectural ticker strip (hairline vertical dividers, zero inner boxes) */}
            {txProofRun === "browser-f4" ? (
              <dl className="mt-8 grid grid-cols-1 divide-y divide-border-subtle border-y border-border-subtle bg-bg-surface sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
                <div className="px-5 py-5">
                  <dt className="text-[0.8125rem] text-ink-muted">
                    Ticket A (7.5% tranche, $8k bid)
                  </dt>
                  <dd className="mt-2 font-mono text-[0.9375rem] font-semibold num-tabular text-ink-primary">
                    $5,000 filled · $3,000 refund
                  </dd>
                  <dd className="mt-0.5 font-mono text-[0.8125rem] num-tabular text-solvency-repaid">
                    $30.82 accrued coupon
                  </dd>
                </div>
                <div className="px-5 py-5">
                  <dt className="text-[0.8125rem] text-ink-muted">
                    Ticket B (10.5%, above 9% cap)
                  </dt>
                  <dd className="mt-2 font-mono text-[0.9375rem] font-semibold num-tabular text-ink-primary">
                    $0 filled · $2,000 refund
                  </dd>
                  <dd className="mt-0.5 font-mono text-[0.8125rem] num-tabular text-ink-muted">
                    $0.00 accrued coupon
                  </dd>
                </div>
                <div className="px-5 py-5">
                  <dt className="text-[0.8125rem] text-ink-muted">
                    Exact 6-decimal repayment
                  </dt>
                  <dd className="mt-2 font-mono text-[0.9375rem] font-semibold num-tabular text-ink-primary">
                    5,030.821917 cUSDC
                  </dd>
                  <dd className="mt-0.5 font-mono text-[0.8125rem] text-ink-muted">
                    Auto-filled from EIP-712 decrypt
                  </dd>
                </div>
                <div className="px-5 py-5">
                  <dt className="text-[0.8125rem] text-ink-muted">
                    Relayer &amp; audit proof
                  </dt>
                  <dd className="mt-2 font-mono text-[0.9375rem] font-semibold num-tabular text-status-ok">
                    repaidFlag = true
                  </dd>
                  <dd className="mt-0.5 font-mono text-[0.8125rem] text-ink-muted">
                    Audit ACL granted on-chain
                  </dd>
                </div>
              </dl>
            ) : null}

            <div
              tabIndex={0}
              role="region"
              aria-label="Live BSC Testnet transaction hashes"
              className="mt-6 overflow-x-auto border-y border-border-subtle bg-bg-surface"
            >
              <table className="w-full min-w-[600px] border-collapse text-start text-[0.9375rem]">
                <thead className="border-b border-border-strong bg-bg-inset/70 text-[0.8125rem] font-semibold text-ink-secondary">
                  <tr>
                    <th className="px-5 py-3.5 text-start">Lifecycle step</th>
                    <th className="px-4 py-3.5 text-start">Transaction hash</th>
                    <th className="px-5 py-3.5 text-end">Gas used</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {(txProofRun === "browser-f4"
                    ? LIVE_BROWSER_E2E_PROOFS
                    : LIVE_E2E_TX_PROOFS
                  ).map((row) => (
                    <tr key={row.txHash} className="hover-surface">
                      <td className="px-5 py-3.5 font-medium text-ink-primary">
                        {row.step}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[0.8125rem] num-tabular">
                        <a
                          href={getBscScanUrl("tx", row.txHash, CHAIN_ID)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-accent underline underline-offset-4"
                        >
                          <span>{truncateHex(row.txHash, 14, 10)}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </td>
                      <td className="px-5 py-3.5 text-end font-mono text-[0.8125rem] num-tabular text-ink-secondary">
                        {row.gasUsed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Dramatic FHEVM HCU Telemetry Band */}
          <section
            aria-labelledby="hcu-heading"
            className="border-b border-border-subtle py-12 lg:py-16"
          >
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div>
                <h2
                  id="hcu-heading"
                  className="font-serif text-[clamp(1.65rem,2.2vw,2.15rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink-primary"
                >
                  FHEVM HCU budget telemetry
                </h2>
                <p className="mt-2 max-w-[60ch] text-[0.9375rem] text-ink-secondary">
                  Measured homomorphic compute unit consumption under worst-case
                  8-ticket synchronous clearing and maturity settlement.
                </p>
              </div>
              <div className="inline-flex shrink-0 items-center gap-2 font-mono text-[0.8125rem] num-tabular text-ink-secondary">
                <Cpu
                  className="h-4 w-4 shrink-0 text-brass"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>
                  Bytecode:{" "}
                  <strong className="text-ink-primary">
                    {formatNumber(PROTOCOL_LIMITS.runtimeBytecodeBytes)}
                  </strong>{" "}
                  / {formatNumber(PROTOCOL_LIMITS.eip170LimitBytes)} bytes (
                  {PROTOCOL_LIMITS.runtimeBytecodePercent}% EIP-170)
                </span>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-x-12 gap-y-0 border-t border-border-subtle md:grid-cols-2">
              {VERIFIED_HCU_METRICS.map((metric) => {
                const isHighUtilization = metric.percentage >= 85;
                return (
                  <div
                    key={metric.id}
                    className="border-b border-border-subtle py-7"
                  >
                    <div className="flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-[0.9375rem] font-semibold text-ink-primary">
                          {metric.label}
                        </p>
                        <p className="mt-0.5 text-sm text-ink-secondary">
                          {metric.scenario}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "font-mono text-[2.25rem] font-semibold leading-none tracking-[-0.03em] num-tabular shrink-0",
                          isHighUtilization
                            ? "text-status-warning"
                            : "text-status-ok"
                        )}
                      >
                        {metric.percentage.toFixed(1)}%
                      </span>
                    </div>

                    {/* Ultra-crisp 4px architectural precision bar */}
                    <div
                      role="meter"
                      aria-label={metric.label}
                      aria-valuemin={0}
                      aria-valuemax={metric.limit}
                      aria-valuenow={metric.used}
                      className="mt-4 h-[4px] w-full overflow-hidden bg-bg-elevated"
                    >
                      <div
                        className={cn(
                          "h-full",
                          isHighUtilization
                            ? "bg-status-warning"
                            : "bg-status-ok"
                        )}
                        style={{ width: `${Math.min(100, metric.percentage)}%` }}
                      />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[0.8125rem] num-tabular">
                      <span className="text-ink-primary">
                        {formatNumber(metric.used)} /{" "}
                        {formatNumber(metric.limit)} HCU
                      </span>
                      <span className="text-ink-muted">
                        {(100 - metric.percentage).toFixed(1)}% headroom
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink-secondary">
                      {metric.note}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 5. Sourcify & Network Parity Ledger */}
          <section
            aria-labelledby="parity-heading"
            className="pt-12 lg:pt-16"
          >
            <div className="mb-6">
              <h2
                id="parity-heading"
                className="font-serif text-[clamp(1.65rem,2.2vw,2.15rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink-primary"
              >
                BSC Testnet (97) to Mainnet (56)
              </h2>
              <p className="mt-2 text-[0.9375rem] text-ink-secondary">
                ClearBook deploys with zero Solidity code changes between BSC
                Testnet cUSDCMock and BSC Mainnet cUSDT.
              </p>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Network parity matrix"
              className="overflow-x-auto border-y border-border-subtle bg-bg-surface"
            >
              <table className="w-full min-w-[640px] border-collapse text-start text-[0.9375rem]">
                <thead className="border-b border-border-strong bg-bg-inset/70 text-[0.8125rem] font-semibold text-ink-secondary">
                  <tr>
                    <th className="px-5 py-3.5 text-start">Attribute</th>
                    <th className="px-4 py-3.5 text-start">BSC Testnet (97)</th>
                    <th className="px-4 py-3.5 text-start">BSC Mainnet (56)</th>
                    <th className="px-5 py-3.5 text-start">Parity note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {NETWORK_PARITY_ROWS.map((row) => (
                    <tr key={row.attribute} className="hover-surface">
                      <td className="px-5 py-4 font-medium text-ink-primary">
                        {row.attribute}
                      </td>
                      <td className="px-4 py-4 font-mono text-[0.8125rem] num-tabular text-ink-primary">
                        {row.testnet}
                      </td>
                      <td className="px-4 py-4 font-mono text-[0.8125rem] num-tabular text-ink-primary">
                        {row.mainnet}
                      </td>
                      <td className="px-5 py-4 text-sm text-ink-secondary">
                        {row.parityNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>

      <ConnectWalletModal
        open={walletModalOpen}
        connected={wallet.connected}
        connectors={actions.connectors}
        onClose={() => setWalletModalOpen(false)}
        onSelectConnector={(connector, onErr) => {
          actions.connectWithConnector(connector, onErr);
        }}
      />

      <ShieldFaucetModal
        open={shieldModalOpen}
        onClose={() => setShieldModalOpen(false)}
        wallet={wallet}
        txPending={actions.txPending}
        stepLabel={actions.activeStepLabel}
        onMintTestToken={(amt) => void actions.mintUsdc(amt)}
        onMintAndShield={(amt) => {
          void actions.shieldUsdc(amt, true).then((ok) => {
            if (ok) setShieldModalOpen(false);
          });
        }}
        onShieldSubmit={(amt) => {
          void actions.shieldUsdc(amt, false).then((ok) => {
            if (ok) setShieldModalOpen(false);
          });
        }}
      />
    </div>
  );
}
