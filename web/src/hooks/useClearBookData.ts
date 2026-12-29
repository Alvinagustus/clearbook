"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatUnits } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { useClearBookFhe } from "@/components/Providers";
import {
  CHAIN_ID,
  CLEARBOOK_ADDRESS,
  CUSDC_ADDRESS,
  USDC_MOCK_ADDRESS,
} from "@/lib/contracts/addresses";
import { CLEARBOOK_ABI } from "@/lib/contracts/ClearBook.abi";
import { ERC20_MOCK_ABI, ERC7984_ABI } from "@/lib/contracts/tokenAbis";
import {
  PUBLIC_YIELD_TRANCHES,
  TOKEN_DECIMALS,
  ZERO_HANDLE,
} from "@/lib/proofData";
import type {
  FacilityState,
  FacilitySummary,
  LenderPosition,
  SolvencyStatus,
  UiState,
  WalletSummary,
  YieldTrancheBps,
} from "@/types/clearbook";

function toFacilityCode(id: number): string {
  return `CB-${String(id).padStart(4, "0")}`;
}

function toYieldTranches(
  raw: readonly [number, number, number, number, number]
): readonly YieldTrancheBps[] {
  const mapped = raw.map((r) => Number(r) as YieldTrancheBps);
  return mapped.length === 5 ? mapped : PUBLIC_YIELD_TRANCHES;
}

function deriveFacilityState(
  rawState: number,
  proceedsDrawn: boolean,
  hasRepaymentSubmission: boolean,
  publicRepaid: boolean | null | undefined
): { state: FacilityState; solvency: SolvencyStatus } {
  if (rawState === 0) {
    return { state: "OPEN", solvency: "PENDING" };
  }
  if (rawState === 2) {
    return { state: "CANCELLED", solvency: "PENDING" };
  }
  if (hasRepaymentSubmission && publicRepaid === true) {
    return { state: "REPAID", solvency: "REPAID" };
  }
  if (proceedsDrawn) {
    return { state: "DRAWN", solvency: "PENDING" };
  }
  return { state: "CLEARED", solvency: "PENDING" };
}

export interface ClearBookDataResult {
  facilities: FacilitySummary[];
  positions: LenderPosition[];
  wallet: WalletSummary;
  cUsdcBalanceHandle: `0x${string}` | null;
  decryptedCUsdcUsd: number | undefined;
  setDecryptedCUsdcUsd: (value: number | undefined) => void;
  publicRepaidMap: Record<number, boolean | null>;
  setPublicRepaid: (facilityId: number, value: boolean) => void;
  uiState: UiState;
  errorMessage: string | undefined;
  refetch: () => Promise<void>;
  connectedChainId: number | undefined;
  mounted: boolean;
}

const REPAID_CACHE_KEY = `clearbook:repaid:${CLEARBOOK_ADDRESS.toLowerCase()}`;

function readRepaidCache(): Record<number, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(REPAID_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<number, boolean> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const id = Number(k);
      if (Number.isFinite(id) && v === true) out[id] = true;
    }
    return out;
  } catch {
    return {};
  }
}

function writeRepaidCache(map: Record<number, boolean | null>): void {
  if (typeof window === "undefined") return;
  try {
    const onlyTrue: Record<string, true> = {};
    for (const [k, v] of Object.entries(map)) {
      if (v === true) onlyTrue[k] = true;
    }
    window.localStorage.setItem(REPAID_CACHE_KEY, JSON.stringify(onlyTrue));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export function useClearBookData(
  selectedFacilityId: number | null
): ClearBookDataResult {
  const publicClient = usePublicClient({ chainId: CHAIN_ID });
  const { address, isConnected, chainId } = useAccount();
  const { sdk } = useClearBookFhe();

  const [mounted, setMounted] = useState(false);
  const [facilities, setFacilities] = useState<FacilitySummary[]>([]);
  const [positions, setPositions] = useState<LenderPosition[]>([]);
  const [erc20BalanceUsd, setErc20BalanceUsd] = useState<number | undefined>(
    undefined
  );
  const [cUsdcBalanceHandle, setCUsdcBalanceHandle] = useState<
    `0x${string}` | null
  >(null);
  const [decryptedCUsdcUsd, setDecryptedCUsdcUsd] = useState<
    number | undefined
  >(undefined);
  const [operatorApproved, setOperatorApproved] = useState(false);
  const [publicRepaidMap, setPublicRepaidMap] = useState<
    Record<number, boolean | null>
  >({});
  const autoCheckedHandlesRef = useRef<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(
    undefined
  );

  useEffect(() => {
    setMounted(true);
    const cached = readRepaidCache();
    if (Object.keys(cached).length > 0) {
      setPublicRepaidMap((prev) => ({ ...cached, ...prev }));
    }
  }, []);

  // Reset decrypted balance when wallet changes or disconnects.
  useEffect(() => {
    setDecryptedCUsdcUsd(undefined);
  }, [address]);

  const setPublicRepaid = useCallback((facilityId: number, value: boolean) => {
    setPublicRepaidMap((prev) => {
      const next = { ...prev, [facilityId]: value };
      if (value) writeRepaidCache(next);
      return next;
    });
  }, []);

  const fetchAll = useCallback(async () => {
    if (!publicClient) return;
    setErrorMessage(undefined);

    try {
      const countBig = await publicClient.readContract({
        address: CLEARBOOK_ADDRESS,
        abi: CLEARBOOK_ABI,
        functionName: "facilityCount",
      });
      const count = Number(countBig);

      const loadedFacilities: FacilitySummary[] = [];
      const loadedPositions: LenderPosition[] = [];
      const userAddrLower = isConnected && address ? address.toLowerCase() : null;

      await Promise.all(
        Array.from({ length: count }, async (_, id) => {
          const [view, handles] = await Promise.all([
            publicClient.readContract({
              address: CLEARBOOK_ADDRESS,
              abi: CLEARBOOK_ABI,
              functionName: "getFacility",
              args: [BigInt(id)],
            }),
            publicClient.readContract({
              address: CLEARBOOK_ADDRESS,
              abi: CLEARBOOK_ABI,
              functionName: "getFacilityHandles",
              args: [BigInt(id)],
            }),
          ]);

          const tierRates = toYieldTranches(view.tierRatesBps);
          const rawState = Number(view.state);
          const ticketCount = Number(view.ticketCount);
          const { state, solvency } = deriveFacilityState(
            rawState,
            view.proceedsDrawn,
            view.hasRepaymentSubmission,
            null
          );

          loadedFacilities[id] = {
            id,
            code: toFacilityCode(id),
            name: view.name,
            issuerAddress: view.issuer,
            issuerLabel: view.issuer,
            tenorDays: Number(view.tenorDays),
            maturityTimestamp:
              Number(view.closeTime) + Number(view.tenorDays) * 86_400,
            bookCloseTimestamp: Number(view.closeTime),
            ticketCount,
            maxTickets: 8,
            ticketCapUsd: 10_000_000,
            state,
            solvency,
            repaidFlagPublished: view.hasRepaymentSubmission,
            yieldTranchesBps: tierRates,
            targetPrincipalHandle: handles.targetPrincipal,
            maxRateTierHandle: handles.maxRateBps,
            clearingRateHandle: ZERO_HANDLE,
            raisedPrincipalHandle: handles.totalRaised,
            gracePeriodSeconds: Number(view.gracePeriod),
            proceedsDrawn: view.proceedsDrawn,
            hasRepaymentSubmission: view.hasRepaymentSubmission,
            totalInterestOwedHandle: handles.totalInterestOwed,
            totalRepaymentOwedHandle: handles.totalRepaymentOwed,
            repaidFlagHandle: handles.repaidFlag,
            tierAllocatedHandles: handles.tierAllocated,
            publicRepaidVerified: null,
          };

          if (userAddrLower && ticketCount > 0) {
            const ticketReads = await Promise.all(
              Array.from({ length: ticketCount }, async (_, tId) => {
                const tView = await publicClient.readContract({
                  address: CLEARBOOK_ADDRESS,
                  abi: CLEARBOOK_ABI,
                  functionName: "getTicket",
                  args: [BigInt(id), tId],
                });
                if (tView.lender.toLowerCase() !== userAddrLower) return null;
                const tHandles = await publicClient.readContract({
                  address: CLEARBOOK_ADDRESS,
                  abi: CLEARBOOK_ABI,
                  functionName: "getTicketHandles",
                  args: [BigInt(id), tId],
                });
                return { tId, tView, tHandles };
              })
            );

            for (const entry of ticketReads) {
              if (!entry) continue;
              const tierIndex = Number(entry.tView.tierIndex);
              const trancheBps =
                tierRates[tierIndex] ?? PUBLIC_YIELD_TRANCHES[0];
              loadedPositions.push({
                id: `${id}-${entry.tId}`,
                facilityId: id,
                ticketId: entry.tId,
                tierIndex,
                tenorDays: Number(view.tenorDays),
                facilityName: view.name,
                facilityState: state,
                trancheBps,
                commitmentHandle: entry.tHandles.committed,
                filledHandle: entry.tHandles.filled,
                refundHandle: entry.tHandles.refunded,
                couponHandle: entry.tHandles.filled,
                repaymentClaimedHandle: entry.tHandles.repaymentClaimed,
                refundClaimed: entry.tView.refundClaimed,
                repaymentClaimed: false,
              });
            }
          }
        })
      );

      setFacilities(loadedFacilities.filter(Boolean));
      setPositions(
        loadedPositions.sort(
          (a, b) =>
            a.facilityId - b.facilityId || (a.ticketId ?? 0) - (b.ticketId ?? 0)
        )
      );

      if (isConnected && address) {
        const [rawUsdcBal, rawCUsdcHandle, isOp] = await Promise.all([
          publicClient.readContract({
            address: USDC_MOCK_ADDRESS,
            abi: ERC20_MOCK_ABI,
            functionName: "balanceOf",
            args: [address],
          }),
          publicClient.readContract({
            address: CUSDC_ADDRESS,
            abi: ERC7984_ABI,
            functionName: "confidentialBalanceOf",
            args: [address],
          }),
          publicClient.readContract({
            address: CUSDC_ADDRESS,
            abi: ERC7984_ABI,
            functionName: "isOperator",
            args: [address, CLEARBOOK_ADDRESS],
          }),
        ]);

        setErc20BalanceUsd(Number(formatUnits(rawUsdcBal, TOKEN_DECIMALS)));
        setCUsdcBalanceHandle(rawCUsdcHandle);
        setOperatorApproved(Boolean(isOp));
      } else {
        setErc20BalanceUsd(undefined);
        setCUsdcBalanceHandle(null);
        setOperatorApproved(false);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to read ClearBook state from BSC Testnet RPC.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  }, [publicClient, address, isConnected]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // Automatically resolve public 1-bit repayment status via Zama Relayer
  // for any facility with a repayment submission not yet cached as repaid.
  useEffect(() => {
    if (!sdk || facilities.length === 0) return;
    const pending = facilities.filter(
      (f) =>
        f.hasRepaymentSubmission &&
        f.repaidFlagHandle &&
        f.repaidFlagHandle !== ZERO_HANDLE &&
        publicRepaidMap[f.id] !== true &&
        !autoCheckedHandlesRef.current.has(f.repaidFlagHandle)
    );
    if (pending.length === 0) return;

    const handles = pending.map((f) => f.repaidFlagHandle as `0x${string}`);
    for (const h of handles) autoCheckedHandlesRef.current.add(h);

    let cancelled = false;
    void sdk.decryption
      .decryptPublicValues(handles)
      .then((res) => {
        if (cancelled) return;
        const updates: Record<number, boolean> = {};
        for (const f of pending) {
          const val = res.clearValues[f.repaidFlagHandle as `0x${string}`];
          const isRepaid =
            val === true || val === 1n || val === 1 || val === "1" || val === "true";
          updates[f.id] = isRepaid;
        }
        if (Object.keys(updates).length > 0) {
          setPublicRepaidMap((prev) => {
            const next = { ...prev, ...updates };
            writeRepaidCache(next);
            return next;
          });
        }
      })
      .catch(() => {
        // Silent background fallback; user can still click Verify repayment manually.
      });

    return () => {
      cancelled = true;
    };
  }, [sdk, facilities, publicRepaidMap]);

  const displayedFacilities = useMemo(() => {
    return facilities.map((f) => {
      const verified = publicRepaidMap[f.id];
      if (f.hasRepaymentSubmission && verified === true && f.state !== "REPAID") {
        return {
          ...f,
          state: "REPAID" as FacilityState,
          solvency: "REPAID" as SolvencyStatus,
          publicRepaidVerified: true,
        };
      }
      if (verified !== undefined && verified !== f.publicRepaidVerified) {
        return { ...f, publicRepaidVerified: verified };
      }
      return f;
    });
  }, [facilities, publicRepaidMap]);

  const displayedPositions = useMemo(() => {
    return positions.map((p) => {
      const fac = displayedFacilities.find((f) => f.id === p.facilityId);
      if (!fac || fac.state === p.facilityState) return p;
      return { ...p, facilityState: fac.state };
    });
  }, [positions, displayedFacilities]);

  const connected = mounted && isConnected && Boolean(address);
  const selectedFac =
    displayedFacilities.find((f) => f.id === selectedFacilityId) ?? null;

  const wallet: WalletSummary = useMemo(
    () => ({
      connected,
      address: connected ? address : undefined,
      chainId: connected ? chainId : CHAIN_ID,
      expectedChainId: CHAIN_ID,
      cUsdcBalanceUsd: connected ? decryptedCUsdcUsd : undefined,
      erc20BalanceUsd: connected ? erc20BalanceUsd : undefined,
      operatorApproved: connected ? operatorApproved : false,
      isIssuer:
        connected && address && selectedFac
          ? selectedFac.issuerAddress.toLowerCase() === address.toLowerCase()
          : false,
    }),
    [
      connected,
      address,
      chainId,
      decryptedCUsdcUsd,
      erc20BalanceUsd,
      operatorApproved,
      selectedFac,
    ]
  );

  const uiState: UiState = loading
    ? "loading"
    : errorMessage && displayedFacilities.length === 0
      ? "error"
      : displayedFacilities.length === 0
        ? "empty"
        : "populated";

  return {
    facilities: displayedFacilities,
    positions: displayedPositions,
    wallet,
    cUsdcBalanceHandle,
    decryptedCUsdcUsd,
    setDecryptedCUsdcUsd,
    publicRepaidMap,
    setPublicRepaid,
    uiState,
    errorMessage,
    refetch: fetchAll,
    connectedChainId: connected ? chainId : undefined,
    mounted,
  };
}
