"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExternalLink } from "lucide-react";
import type { Hash } from "viem";
import { AuditorModal } from "@/components/AuditorModal";
import { ConnectWalletModal } from "@/components/ConnectWalletModal";
import { FacilitiesDirectory } from "@/components/FacilitiesDirectory";
import { Header } from "@/components/Header";
import { MyPositionsTable } from "@/components/MyPositionsTable";
import { OrderDesk } from "@/components/OrderDesk";
import { useClearBookFhe } from "@/components/Providers";
import { ShieldFaucetModal } from "@/components/ShieldFaucetModal";
import { DeskLayoutSkeleton } from "@/components/StateViews";
import {
  useClearBookActions,
  type DecryptedPositionValues,
} from "@/hooks/useClearBookActions";
import { useClearBookData } from "@/hooks/useClearBookData";
import { CHAIN_ID, CLEARBOOK_ADDRESS } from "@/lib/contracts/addresses";
import { getBscScanUrl } from "@/lib/utils";
import type { FacilityFilter } from "@/types/clearbook";

type ActiveModal =
  | null
  | { kind: "wallet" }
  | { kind: "shield" }
  | { kind: "auditor"; id: number; name: string; ticketId?: number };

const VALID_FILTERS: readonly FacilityFilter[] = [
  "ALL",
  "OPEN",
  "ACTIVE",
  "REPAID",
];

function parseFilterParam(raw: string | null): FacilityFilter {
  const upper = (raw || "").toUpperCase() as FacilityFilter;
  return VALID_FILTERS.includes(upper) ? upper : "ALL";
}

function parseLoanParam(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function getClaimedCacheKey(walletAddress: string): string {
  return `clearbook:claimed:${CLEARBOOK_ADDRESS.toLowerCase()}:${walletAddress.toLowerCase()}`;
}

function readClaimedCache(walletAddress?: string): Record<string, boolean> {
  if (typeof window === "undefined" || !walletAddress) return {};
  try {
    const raw = window.localStorage.getItem(getClaimedCacheKey(walletAddress));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === true) out[k] = true;
    }
    return out;
  } catch {
    return {};
  }
}

function writeClaimedCache(
  walletAddress: string | undefined,
  map: Record<string, boolean>
): void {
  if (typeof window === "undefined" || !walletAddress) return;
  try {
    const onlyTrue: Record<string, true> = {};
    for (const [k, v] of Object.entries(map)) {
      if (v === true) onlyTrue[k] = true;
    }
    window.localStorage.setItem(
      getClaimedCacheKey(walletAddress),
      JSON.stringify(onlyTrue)
    );
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

/**
 * Route 2 (/desk): Dedicated Lender workspace.
 * Pure lending flow: browse loans, submit private offers, reveal numbers, claim refunds & payouts.
 */
export function DeskShell() {
  const searchParams = useSearchParams();

  const [filter, setFilter] = useState<FacilityFilter>(() =>
    parseFilterParam(searchParams.get("filter"))
  );
  const [selectedFacilityId, setSelectedFacilityId] = useState<number | null>(
    () => parseLoanParam(searchParams.get("loan"))
  );
  const [decrypted, setDecrypted] = useState(false);
  const [decrypting, setDecrypting] = useState(false);
  const [decryptedMap, setDecryptedMap] = useState<
    Record<string, DecryptedPositionValues>
  >({});
  const [claimedRepaymentIds, setClaimedRepaymentIds] = useState<
    Record<string, boolean>
  >({});
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [statusNotice, setStatusNotice] = useState<{
    message: string;
    txHash?: Hash;
  } | null>(null);

  const { fheStatus, fheError, retryFhe } = useClearBookFhe();

  const {
    facilities,
    positions,
    wallet,
    cUsdcBalanceHandle,
    setDecryptedCUsdcUsd,
    setPublicRepaid,
    uiState,
    errorMessage,
    refetch,
  } = useClearBookData(selectedFacilityId);

  const syncUrl = useCallback(
    (nextFilter: FacilityFilter, nextLoanId: number | null) => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      if (nextFilter === "ALL") params.delete("filter");
      else params.set("filter", nextFilter.toLowerCase());
      if (nextLoanId === null) params.delete("loan");
      else params.set("loan", String(nextLoanId));
      const query = params.toString();
      const nextUrl = query ? `/desk?${query}` : "/desk";
      window.history.replaceState(null, "", nextUrl);
    },
    []
  );

  useEffect(() => {
    if (selectedFacilityId === null && facilities.length > 0) {
      setSelectedFacilityId(facilities[0].id);
    }
  }, [facilities, selectedFacilityId]);

  useEffect(() => {
    setDecrypted(false);
    setDecryptedMap({});
    setClaimedRepaymentIds(readClaimedCache(wallet.address));
  }, [wallet.address]);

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

  const selectedFacility =
    facilities.find((item) => item.id === selectedFacilityId) ??
    facilities[0] ??
    null;

  const enrichedPositions = useMemo(() => {
    return positions.map((pos) => {
      const dec = decryptedMap[pos.id];
      const localClaimed = Boolean(claimedRepaymentIds[pos.id]);
      if (!dec && !localClaimed) return pos;
      return {
        ...pos,
        ...(dec
          ? {
              decryptedCommitmentUsd: dec.committedUsd,
              decryptedFilledUsd: dec.filledUsd,
              decryptedRefundUsd: dec.refundUsd,
              decryptedCouponUsd: dec.couponUsd,
            }
          : {}),
        repaymentClaimed: Boolean(dec?.repaymentClaimed || localClaimed),
      };
    });
  }, [positions, decryptedMap, claimedRepaymentIds]);

  const handleToggleDecrypt = async () => {
    if (decrypted) {
      setDecrypted(false);
      return;
    }
    setDecrypting(true);
    const result = await actions.decryptMyPositions(
      positions,
      cUsdcBalanceHandle
    );
    setDecrypting(false);
    if (result) {
      setDecryptedMap(result);
      setDecrypted(true);
      const newlyClaimed: Record<string, boolean> = {};
      for (const [posId, val] of Object.entries(result)) {
        if (val.repaymentClaimed) newlyClaimed[posId] = true;
      }
      if (Object.keys(newlyClaimed).length > 0) {
        setClaimedRepaymentIds((prev) => {
          const next = { ...prev, ...newlyClaimed };
          writeClaimedCache(wallet.address, next);
          return next;
        });
      }
    }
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
              Lend
            </h1>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-secondary">
              Choose an open corporate loan on BNB Chain, pick an interest rate,
              and submit a private offer powered by Zama FHE.
            </p>
          </div>
          <Link
            href="/borrow"
            className="text-xs font-semibold text-accent underline underline-offset-4"
          >
            Looking to raise a loan? Go to Borrow
          </Link>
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
        ) : (
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <FacilitiesDirectory
                facilities={facilities}
                selectedFacilityId={selectedFacility?.id ?? null}
                filter={filter}
                uiState={uiState}
                errorMessage={errorMessage}
                onFilterChange={(nextFilter) => {
                  setFilter(nextFilter);
                  syncUrl(nextFilter, selectedFacilityId);
                }}
                onSelectFacility={(id) => {
                  setSelectedFacilityId(id);
                  syncUrl(filter, id);
                }}
                onRetry={() => void refetch()}
              />
            </div>

            <div className="lg:col-span-8">
              <OrderDesk
                facility={selectedFacility}
                wallet={wallet}
                fheStatus={fheStatus}
                uiState={uiState}
                errorMessage={errorMessage}
                txPending={actions.txPending}
                activeStepLabel={actions.activeStepLabel}
                railStatuses={actions.railStatuses}
                onConnectWallet={() => setActiveModal({ kind: "wallet" })}
                onOpenShieldModal={() => setActiveModal({ kind: "shield" })}
                onSetOperator={() => void actions.setOperator()}
                onSubmitTicket={(amount, _trancheBps, tierIndex) => {
                  if (!selectedFacility) return;
                  void actions.submitTicket(
                    selectedFacility.id,
                    tierIndex,
                    amount
                  );
                }}
                onClearBook={(id) => void actions.clearBook(id)}
                onPublishSolvency={(id) => {
                  const target = facilities.find((f) => f.id === id);
                  if (!target?.repaidFlagHandle) {
                    announce("No repayment proof available for this loan yet.");
                    return;
                  }
                  void actions.verifyPublicSolvency(
                    id,
                    target.repaidFlagHandle
                  );
                }}
                onRetry={() => void refetch()}
              />
            </div>
          </div>
        )}

        {uiState !== "loading" ? (
          <MyPositionsTable
            positions={enrichedPositions}
            connected={wallet.connected}
            decrypted={decrypted}
            decrypting={decrypting}
            txPending={actions.txPending}
            uiState="populated"
            errorMessage={errorMessage}
            onConnectWallet={() => setActiveModal({ kind: "wallet" })}
            onToggleDecrypt={() => void handleToggleDecrypt()}
            onClaimRefund={(positionId) => {
              const pos = positions.find((p) => p.id === positionId);
              if (pos) void actions.claimRefund(pos);
            }}
            onClaimRepayment={(positionId) => {
              const pos = positions.find((p) => p.id === positionId);
              if (!pos) return;
              void actions.claimRepayment(pos).then((ok) => {
                if (ok && pos.facilityState === "REPAID") {
                  setClaimedRepaymentIds((prev) => {
                    const next = { ...prev, [pos.id]: true };
                    writeClaimedCache(wallet.address, next);
                    return next;
                  });
                  setDecryptedMap((prev) =>
                    prev[pos.id]
                      ? {
                          ...prev,
                          [pos.id]: {
                            ...prev[pos.id],
                            repaymentClaimed: true,
                          },
                        }
                      : prev
                  );
                }
              });
            }}
            onOpenAuditorModal={(id, name, ticketId) => {
              setActiveModal({ kind: "auditor", id, name, ticketId });
            }}
            onRetry={() => void refetch()}
          />
        ) : null}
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

      <AuditorModal
        open={activeModal?.kind === "auditor"}
        facilityId={activeModal?.kind === "auditor" ? activeModal.id : null}
        facilityName={activeModal?.kind === "auditor" ? activeModal.name : ""}
        txPending={actions.txPending}
        onClose={() => setActiveModal(null)}
        onGrantAccess={(facilityId, auditorAddress) => {
          const ticketId =
            activeModal?.kind === "auditor" ? activeModal.ticketId : undefined;
          void actions
            .grantAuditAccess(facilityId, auditorAddress, false, ticketId)
            .then((ok) => {
              if (ok) setActiveModal(null);
            });
        }}
      />
    </div>
  );
}
