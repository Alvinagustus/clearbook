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

      <main
        id="main-content"
        className="mx-auto max-w-desk px-4 pb-16 pt-6 sm:px-6"
      >
        {/* Page Header */}
        <div className="mb-6 flex flex-col justify-between gap-3 border-b border-border-subtle pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
              Cryptographic audit & verification
            </p>
            <h1 className="mt-1 font-serif text-[clamp(2rem,3.2vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-ink-primary">
              Verification & proof
            </h1>
            <p className="mt-2 max-w-[68ch] text-[0.9375rem] leading-relaxed text-ink-secondary">
              Live BSC Testnet ciphertext handles, Zama Relayer 1-bit public
              solvency verification, verified FHEVM HCU budgets, and
              Sourcify exact_match deployment proofs.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <a
              href={PROTOCOL_LIMITS.sourcifyUrl}
              target="_blank"
              rel="noreferrer"
              className="press-btn hover-surface inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-control bg-bg-surface px-3 text-xs font-semibold text-ink-primary no-underline"
            >
              <span>Sourcify exact_match</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <a
              href={getBscScanUrl("address", CLEARBOOK_ADDRESS, CHAIN_ID)}
              target="_blank"
              rel="noreferrer"
              className="press-btn hover-surface inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-control bg-bg-surface px-3 text-xs font-semibold text-ink-primary no-underline"
            >
              <span>BscScan Testnet</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {notice ? (
          <div
            role="status"
            className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-bg-inset px-4 py-2.5 text-xs text-ink-secondary"
          >
            <span>{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="font-semibold text-ink-primary underline underline-offset-2"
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

        {/* 1. 3-Perspective Segmented Switcher */}
        <section
          aria-labelledby="perspective-heading"
          className="surface-card p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-4 lg:flex-row lg:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
                Privacy boundary proof (live RPC)
              </p>
              <h2
                id="perspective-heading"
                className="mt-0.5 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
              >
                On-chain visibility by role
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Verification perspective"
              className="relative grid w-full grid-cols-1 gap-1 rounded-[10px] border border-border-subtle bg-bg-elevated p-1 sm:grid-cols-3 lg:w-auto lg:min-w-[540px]"
            >
              <span
                aria-hidden="true"
                className="pill-thumb pointer-events-none hidden sm:block absolute inset-y-1 start-1 w-[calc(33.333%-2.66px)] rounded-[6px] bg-bg-surface shadow-sm"
                style={{
                  transform: `translateX(${perspectiveIndex * 100}%)`,
                }}
              />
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
                      "relative z-10 inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150",
                      selected
                        ? "bg-bg-surface text-ink-primary font-semibold shadow-sm sm:bg-transparent sm:shadow-none"
                        : "text-ink-secondary hover-ink"
                    )}
                  >
                    <Icon
                      className="h-3.5 w-3.5 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-4 max-w-[72ch] text-sm text-ink-secondary">
            {activePerspective.description}
          </p>

          <div
            tabIndex={0}
            role="region"
            aria-label="Contract field visibility table"
            className="mt-4 overflow-x-auto rounded-lg border border-border-subtle"
          >
            <table className="w-full min-w-[640px] border-collapse text-start text-sm">
              <thead className="bg-bg-inset text-xs font-semibold uppercase tracking-[0.04em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3 text-start">Field</th>
                  <th className="px-4 py-3 text-start">Solidity type</th>
                  <th className="px-4 py-3 text-start">Visibility class</th>
                  <th className="px-4 py-3 text-start">
                    {activePerspective.label}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle bg-bg-surface">
                {proofRows.map((row) => {
                  const activeValue =
                    activePerspective.id === "public"
                      ? row.publicView
                      : activePerspective.id === "eip712"
                        ? row.eip712View
                        : row.auditorView;
                  return (
                    <tr key={row.field} className="hover-surface">
                      <td className="px-4 py-3 font-medium text-ink-primary">
                        {row.field}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                        {row.solidityType}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold",
                            row.isPublic
                              ? "bg-bg-elevated text-ink-secondary"
                              : "bg-status-info-soft text-status-info"
                          )}
                        >
                          {row.isPublic ? "Public" : "Encrypted"}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs num-tabular text-ink-primary">
                        <bdi>{activeValue}</bdi>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. 1-Bit Solvency Attestation + euint64 Safety Proof */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section
            aria-labelledby="solvency-heading"
            className="surface-card flex flex-col justify-between gap-4 p-5 sm:p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
                  Public attestation (Zama Relayer)
                </p>
                <SolvencyBadge
                  solvency={solvencyResult === true ? "REPAID" : "PENDING"}
                />
              </div>
              <h2
                id="solvency-heading"
                className="mt-1 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
              >
                1-bit solvency flag (repaidFlag)
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                After exact repayment, ClearBook marks a single ebool handle
                publicly decryptable via FHE.makePubliclyDecryptable. Anyone can
                verify settlement via the Zama Testnet Relayer without exposing
                principal or coupon dollars.
              </p>
            </div>

            <div className="rounded-lg border border-border-subtle bg-bg-inset p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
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
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-xs num-tabular text-ink-muted">
                      <CopyValue
                        value={liveRepaidHandle}
                        label="repaidFlag handle"
                        head={10}
                        tail={6}
                      />
                      <span>
                        {solvencyResult === null
                          ? "| Click to query Zama Relayer"
                          : `| decryptPublicValues = ${String(solvencyResult)}`}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleVerifySolvency()}
                  className="press-btn hover-accent inline-flex min-h-[36px] shrink-0 items-center rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {verifying ? "Verifying..." : "Verify live via Relayer"}
                </button>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="bounds-heading"
            className="surface-card flex flex-col justify-between gap-4 p-5 sm:p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
                  Arithmetic safety
                </p>
                <span className="inline-flex items-center gap-1 rounded-md bg-status-ok-soft px-2 py-0.5 text-xs font-semibold text-status-ok">
                  <CheckCircle2
                    className="h-3.5 w-3.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  Verified On-Chain
                </span>
              </div>
              <h2
                id="bounds-heading"
                className="mt-1 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
              >
                euint64 overflow bounds
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Protocol caps ensure every intermediate multiplication inside
                synchronous clearing and O(1) scalar coupon math remains bounded
                safely below the 64-bit unsigned integer ceiling.
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div className="rounded-lg border border-border-subtle bg-bg-inset p-3">
                <dt className="text-ink-muted">Max principal</dt>
                <dd className="mt-1 font-mono text-sm font-semibold num-tabular text-ink-primary">
                  {formatUsd(PROTOCOL_LIMITS.maxFacilityPrincipalUsd)}
                </dd>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-inset p-3">
                <dt className="text-ink-muted">Max ticket</dt>
                <dd className="mt-1 font-mono text-sm font-semibold num-tabular text-ink-primary">
                  {formatUsd(PROTOCOL_LIMITS.maxTicketUsd)}
                </dd>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-inset p-3">
                <dt className="text-ink-muted">Max APR</dt>
                <dd className="mt-1 font-mono text-sm font-semibold num-tabular text-ink-primary">
                  20.0%
                </dd>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-inset p-3">
                <dt className="text-ink-muted">Max tenor</dt>
                <dd className="mt-1 font-mono text-sm font-semibold num-tabular text-ink-primary">
                  {PROTOCOL_LIMITS.maxTenorDays}d
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* 3. Live BSC Testnet E2E Transaction Proof Table */}
        <section
          aria-labelledby="tx-proof-heading"
          className="surface-card mt-6 p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-4 lg:flex-row lg:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
                {txProofRun === "browser-f4"
                  ? "Facility #4 live browser E2E (12/12 confirmed on-chain)"
                  : "Facility #0 seed & Facility #1 CLI lifecycle"}
              </p>
              <h2
                id="tx-proof-heading"
                className="mt-0.5 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
              >
                Live BSC Testnet transactions
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="tablist"
                aria-label="Transaction proof run selector"
                className="inline-flex rounded-lg border border-border-subtle bg-bg-inset p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={txProofRun === "browser-f4"}
                  onClick={() => setTxProofRun("browser-f4")}
                  className={cn(
                    "press-btn rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                    txProofRun === "browser-f4"
                      ? "bg-bg-surface text-ink-primary shadow-sm"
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
                    "press-btn rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                    txProofRun === "cli-f1"
                      ? "bg-bg-surface text-ink-primary shadow-sm"
                      : "text-ink-secondary hover-ink"
                  )}
                >
                  Facility #0 & #1 (Seed)
                </button>
              </div>
              <span className="font-mono text-xs num-tabular text-ink-muted">
                Match {PROTOCOL_LIMITS.sourcifyMatchId}
              </span>
            </div>
          </div>

          {txProofRun === "browser-f4" ? (
            <dl className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-border-subtle bg-bg-inset p-3">
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Ticket A (7.5% · $8k bid)
                </dt>
                <dd className="mt-1 font-mono text-xs font-semibold num-tabular text-ink-primary">
                  $5,000 filled · $3,000 refund · $30.82 coupon
                </dd>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-inset p-3">
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Ticket B (10.5% · above 9% cap)
                </dt>
                <dd className="mt-1 font-mono text-xs font-semibold num-tabular text-ink-primary">
                  $0 filled · $2,000 refund · $0.00 coupon
                </dd>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-inset p-3">
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Exact 6-dec repayment
                </dt>
                <dd className="mt-1 font-mono text-xs font-semibold num-tabular text-ink-primary">
                  5,030.821917 cUSDC (auto-filled)
                </dd>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-inset p-3">
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                  Relayer & audit proof
                </dt>
                <dd className="mt-1 font-mono text-xs font-semibold num-tabular text-status-ok">
                  repaidFlag = true · Audit ACL granted
                </dd>
              </div>
            </dl>
          ) : null}

          <div
            tabIndex={0}
            role="region"
            aria-label="Live BSC Testnet transaction hashes"
            className="mt-4 overflow-x-auto rounded-lg border border-border-subtle"
          >
            <table className="w-full min-w-[600px] border-collapse text-start text-sm">
              <thead className="bg-bg-inset text-xs font-semibold uppercase tracking-[0.04em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3 text-start">Lifecycle step</th>
                  <th className="px-4 py-3 text-start">Transaction hash</th>
                  <th className="px-4 py-3 text-end">Gas used</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle bg-bg-surface">
                {(txProofRun === "browser-f4"
                  ? LIVE_BROWSER_E2E_PROOFS
                  : LIVE_E2E_TX_PROOFS
                ).map((row) => (
                  <tr key={row.txHash} className="hover-surface">
                    <td className="px-4 py-2.5 font-medium text-ink-primary">
                      {row.step}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs num-tabular">
                      <a
                        href={getBscScanUrl("tx", row.txHash, CHAIN_ID)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-accent underline underline-offset-2"
                      >
                        <span>{truncateHex(row.txHash, 12, 8)}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </td>
                    <td className="px-4 py-2.5 text-end font-mono text-xs num-tabular text-ink-secondary">
                      {row.gasUsed}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Verified FHEVM HCU Budget Meters */}
        <section
          aria-labelledby="hcu-heading"
          className="surface-card mt-6 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
                Measured FHEVM telemetry
              </p>
              <h2
                id="hcu-heading"
                className="mt-0.5 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
              >
                FHEVM HCU budget meters
              </h2>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-inset px-3 py-1.5 font-mono text-xs num-tabular text-ink-secondary">
              <Cpu
                className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                Bytecode: {formatNumber(PROTOCOL_LIMITS.runtimeBytecodeBytes)} /{" "}
                {formatNumber(PROTOCOL_LIMITS.eip170LimitBytes)} bytes (
                {PROTOCOL_LIMITS.runtimeBytecodePercent}% EIP-170)
              </span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            {VERIFIED_HCU_METRICS.map((metric) => {
              const isHighUtilization = metric.percentage >= 85;
              return (
                <div
                  key={metric.id}
                  className="rounded-lg border border-border-subtle bg-bg-inset p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink-primary">
                        {metric.label}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {metric.scenario}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "font-mono text-sm font-semibold num-tabular shrink-0",
                        isHighUtilization
                          ? "text-status-warning"
                          : "text-status-ok"
                      )}
                    >
                      {metric.percentage.toFixed(1)}%
                    </span>
                  </div>

                  <div
                    role="meter"
                    aria-label={metric.label}
                    aria-valuemin={0}
                    aria-valuemax={metric.limit}
                    aria-valuenow={metric.used}
                    className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-bg-elevated"
                  >
                    <div
                      className={cn(
                        "h-full rounded-full",
                        isHighUtilization
                          ? "bg-status-warning"
                          : "bg-status-ok"
                      )}
                      style={{ width: `${Math.min(100, metric.percentage)}%` }}
                    />
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono num-tabular text-ink-primary">
                      {formatNumber(metric.used)} /{" "}
                      {formatNumber(metric.limit)} HCU
                    </span>
                    <span className="text-ink-muted">
                      {(100 - metric.percentage).toFixed(1)}% headroom
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-ink-secondary">
                    {metric.note}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. Sourcify & Network Parity Table */}
        <section
          aria-labelledby="parity-heading"
          className="surface-card mt-6 p-5 sm:p-6"
        >
          <div className="border-b border-border-subtle pb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
              Deployment parity
            </p>
            <h2
              id="parity-heading"
              className="mt-0.5 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
            >
              BSC Testnet (97) to Mainnet (56)
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              ClearBook deploys with zero Solidity code changes between BSC
              Testnet cUSDCMock and BSC Mainnet cUSDT.
            </p>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Network parity matrix"
            className="mt-4 overflow-x-auto rounded-lg border border-border-subtle"
          >
            <table className="w-full min-w-[640px] border-collapse text-start text-sm">
              <thead className="bg-bg-inset text-xs font-semibold uppercase tracking-[0.04em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3 text-start">Attribute</th>
                  <th className="px-4 py-3 text-start">BSC Testnet (97)</th>
                  <th className="px-4 py-3 text-start">BSC Mainnet (56)</th>
                  <th className="px-4 py-3 text-start">Parity note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle bg-bg-surface">
                {NETWORK_PARITY_ROWS.map((row) => (
                  <tr key={row.attribute} className="hover-surface">
                    <td className="px-4 py-3 font-medium text-ink-primary">
                      {row.attribute}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs num-tabular text-ink-primary">
                      {row.testnet}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs num-tabular text-ink-primary">
                      {row.mainnet}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {row.parityNote}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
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
