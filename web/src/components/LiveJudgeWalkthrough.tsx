"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Circle, ExternalLink, Loader2, X } from "lucide-react";
import { usePublicClient } from "wagmi";
import { useClearBookFhe } from "@/components/Providers";
import { CLEARBOOK_ABI } from "@/lib/contracts/ClearBook.abi";
import {
  CHAIN_ID,
  CLEARBOOK_ADDRESS,
  CUSDC_ADDRESS,
} from "@/lib/contracts/addresses";
import { LIVE_E2E_TX_PROOFS, PROTOCOL_LIMITS } from "@/lib/proofData";
import { cn, getBscScanUrl } from "@/lib/utils";

type CheckStatus = "idle" | "running" | "pass" | "fail";

interface VerificationCheck {
  id: string;
  title: string;
  status: CheckStatus;
  statusText: string;
  proofUrl?: string;
}

const INITIAL_CHECKS: readonly VerificationCheck[] = [
  {
    id: "contract",
    title: "BNB Chain contract & ERC-7984 token",
    status: "idle",
    statusText: "Not checked",
  },
  {
    id: "handles",
    title: "Private loan data on-chain (Zama FHE)",
    status: "idle",
    statusText: "Not checked",
  },
  {
    id: "wasm",
    title: "Browser Zama FHE encryption",
    status: "idle",
    statusText: "Not checked",
  },
  {
    id: "relayer",
    title: "Live Zama Relayer repayment proof",
    status: "idle",
    statusText: "Not checked",
  },
  {
    id: "receipts",
    title: "Completed BNB Chain loan history",
    status: "idle",
    statusText: "Not checked",
  },
  {
    id: "sourcify",
    title: "Sourcify verified source code",
    status: "idle",
    statusText: "Not checked",
  },
];

interface LiveJudgeWalkthroughProps {
  liveRepaidHandle: string;
  onVerifySolvency: () => Promise<boolean | null>;
  autoRun?: boolean;
}

const ZERO_HANDLE =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

export function LiveJudgeWalkthrough({
  liveRepaidHandle,
  onVerifySolvency,
  autoRun = false,
}: LiveJudgeWalkthroughProps) {
  const publicClient = usePublicClient({ chainId: CHAIN_ID });
  const { sdk, fheStatus } = useClearBookFhe();

  const [checks, setChecks] = useState<VerificationCheck[]>([
    ...INITIAL_CHECKS,
  ]);
  const [running, setRunning] = useState(false);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const hasAutoRun = useRef(false);

  const patchCheck = useCallback(
    (id: string, patch: Partial<VerificationCheck>) => {
      setChecks((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const runSuite = useCallback(async () => {
    if (running) return;
    setRunning(true);
    setSummaryText(null);
    setChecks([...INITIAL_CHECKS]);

    const suiteStart = performance.now();
    let passed = 0;

    // 1. Live BSC Testnet contract & token check
    patchCheck("contract", { status: "running", statusText: "Checking..." });
    try {
      if (!publicClient) throw new Error("Network client unavailable");
      const [bytecode, tokenAddr, loanCount] = await Promise.all([
        publicClient.getBytecode({ address: CLEARBOOK_ADDRESS }),
        publicClient.readContract({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "settlementToken",
        }),
        publicClient.readContract({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "facilityCount",
        }),
      ]);
      if (!bytecode || bytecode.length < 100) {
        throw new Error("Contract not found");
      }
      if (String(tokenAddr).toLowerCase() !== CUSDC_ADDRESS.toLowerCase()) {
        throw new Error("Unexpected token address");
      }
      passed += 1;
      patchCheck("contract", {
        status: "pass",
        statusText: `Active (${Number(loanCount)} loans)`,
        proofUrl: getBscScanUrl("address", CLEARBOOK_ADDRESS, CHAIN_ID),
      });
    } catch {
      patchCheck("contract", { status: "fail", statusText: "Unavailable" });
    }

    // 2. Private loan data check
    patchCheck("handles", { status: "running", statusText: "Checking..." });
    try {
      if (!publicClient) throw new Error("Network client unavailable");
      const [h0, h1] = await Promise.all([
        publicClient.readContract({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "getFacilityHandles",
          args: [0n],
        }),
        publicClient.readContract({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "getFacilityHandles",
          args: [1n],
        }),
      ]);
      const target0 = String(h0.targetPrincipal);
      const rate0 = String(h0.maxRateBps);
      const repaid1 = String(h1.repaidFlag);
      if (
        target0 === ZERO_HANDLE ||
        rate0 === ZERO_HANDLE ||
        repaid1 === ZERO_HANDLE
      ) {
        throw new Error("Missing private values");
      }
      passed += 1;
      patchCheck("handles", {
        status: "pass",
        statusText: "Encrypted on-chain",
      });
    } catch {
      patchCheck("handles", { status: "fail", statusText: "Check failed" });
    }

    // 3. Browser privacy engine check
    patchCheck("wasm", { status: "running", statusText: "Checking..." });
    try {
      if (!sdk || fheStatus === "error") {
        throw new Error("Privacy engine not ready");
      }
      passed += 1;
      patchCheck("wasm", {
        status: "pass",
        statusText: "Ready in browser",
      });
    } catch {
      patchCheck("wasm", { status: "fail", statusText: "Not ready" });
    }

    // 4. Live repayment proof check
    patchCheck("relayer", { status: "running", statusText: "Checking..." });
    try {
      if (!liveRepaidHandle || liveRepaidHandle === ZERO_HANDLE) {
        throw new Error("No repayment handle");
      }
      const isRepaid = await onVerifySolvency();
      if (isRepaid !== true) {
        throw new Error("Repayment check did not return true");
      }
      passed += 1;
      patchCheck("relayer", {
        status: "pass",
        statusText: "Confirmed: Repaid",
      });
    } catch {
      patchCheck("relayer", { status: "fail", statusText: "Unverified" });
    }

    // 5. Completed loan transaction receipts check
    patchCheck("receipts", { status: "running", statusText: "Checking..." });
    try {
      if (!publicClient) throw new Error("Network client unavailable");
      const keyTxs = LIVE_E2E_TX_PROOFS.filter((t) =>
        ["clearBook", "repayFacility", "claimRepayment"].includes(t.step)
      );
      const receipts = await Promise.all(
        keyTxs.map((t) =>
          publicClient.getTransactionReceipt({
            hash: t.txHash as `0x${string}`,
          })
        )
      );
      const allSuccess = receipts.every((r) => r.status === "success");
      if (!allSuccess || receipts.length !== keyTxs.length) {
        throw new Error("Receipt verification failed");
      }
      passed += 1;
      patchCheck("receipts", {
        status: "pass",
        statusText: `${receipts.length} transactions confirmed`,
        proofUrl: getBscScanUrl("tx", keyTxs[0].txHash, CHAIN_ID),
      });
    } catch {
      patchCheck("receipts", { status: "fail", statusText: "Check failed" });
    }

    // 6. Verified source code check
    patchCheck("sourcify", { status: "running", statusText: "Checking..." });
    try {
      const res = await fetch(
        `https://sourcify.dev/server/v2/contract/${CHAIN_ID}/${CLEARBOOK_ADDRESS}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        match?: string;
        creationMatch?: string;
        runtimeMatch?: string;
      };
      if (json.match !== "exact_match" && json.runtimeMatch !== "exact_match") {
        throw new Error("Source not matched");
      }
      passed += 1;
      patchCheck("sourcify", {
        status: "pass",
        statusText: "Exact match",
        proofUrl: PROTOCOL_LIMITS.sourcifyUrl,
      });
    } catch {
      patchCheck("sourcify", { status: "fail", statusText: "Unavailable" });
    }

    const secs = ((performance.now() - suiteStart) / 1000).toFixed(1);
    setSummaryText(`${passed} of 6 checks passed in ${secs}s`);
    setRunning(false);
  }, [fheStatus, liveRepaidHandle, onVerifySolvency, patchCheck, publicClient, running, sdk]);

  useEffect(() => {
    if (autoRun && !hasAutoRun.current && publicClient && sdk) {
      hasAutoRun.current = true;
      void runSuite();
    }
  }, [autoRun, publicClient, runSuite, sdk]);

  return (
    <section
      aria-labelledby="live-check-heading"
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="max-w-2xl">
          <h1
            id="live-check-heading"
            className="font-serif text-[2rem] font-semibold leading-tight tracking-[-0.02em] text-ink-primary sm:text-[2.25rem]"
          >
            60-Second Live Verification
          </h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-secondary">
            Check the live BNB Chain contract, Zama FHE encryption, and Zama
            Relayer repayment proof without connecting a wallet.
          </p>
        </div>

        {/* Single filled primary button on /proof */}
        <button
          type="button"
          disabled={running}
          onClick={() => void runSuite()}
          className="press-btn hover-accent inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          {running
            ? "Running check..."
            : summaryText
              ? "Run check again"
              : "Run live check"}
        </button>
      </div>

      {/* 6 clean hairline rows (zero nested boxes) */}
      <div className="border-y border-border-subtle bg-bg-surface divide-y divide-border-subtle">
        {checks.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-4 px-4 py-3.5"
          >
            <div className="flex min-w-0 items-center gap-3">
              {item.status === "pass" ? (
                <Check
                  className="h-4 w-4 shrink-0 text-solvency-repaid"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
              ) : item.status === "fail" ? (
                <X
                  className="h-4 w-4 shrink-0 text-status-danger"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
              ) : item.status === "running" ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-accent"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className="h-4 w-4 shrink-0 text-border-strong"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <span className="truncate text-sm font-medium text-ink-primary">
                {item.title}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <span
                className={cn(
                  "text-xs font-medium",
                  item.status === "pass"
                    ? "text-solvency-repaid"
                    : item.status === "fail"
                      ? "text-status-danger"
                      : item.status === "running"
                        ? "text-accent"
                        : "text-ink-muted"
                )}
              >
                {item.statusText}
              </span>
              {item.proofUrl ? (
                <a
                  href={item.proofUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Inspect ${item.title}`}
                  className="text-ink-muted hover-ink"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {summaryText ? (
        <p className="text-xs font-medium text-ink-secondary">{summaryText}</p>
      ) : null}
    </section>
  );
}
