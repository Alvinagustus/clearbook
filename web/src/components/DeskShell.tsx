"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ExternalLink, ShieldCheck } from "lucide-react";
import { formatUnits, type Hash } from "viem";
import { AuditorModal } from "@/components/AuditorModal";
import { ConnectWalletModal } from "@/components/ConnectWalletModal";
import { CreateFacilityModal } from "@/components/CreateFacilityModal";
import { FacilitiesDirectory } from "@/components/FacilitiesDirectory";
import { Header } from "@/components/Header";
import { MyPositionsTable } from "@/components/MyPositionsTable";
import { OrderDesk } from "@/components/OrderDesk";
import { useClearBookFhe } from "@/components/Providers";
import { ShieldFaucetModal } from "@/components/ShieldFaucetModal";
import {
  useClearBookActions,
  type DecryptedPositionValues,
} from "@/hooks/useClearBookActions";
import { useClearBookData } from "@/hooks/useClearBookData";
import { CHAIN_ID } from "@/lib/contracts/addresses";
import { TOKEN_DECIMALS } from "@/lib/proofData";
import { formatUsd, getBscScanUrl } from "@/lib/utils";
import type { FacilityFilter } from "@/types/clearbook";

/**
 * Live Web3 desk for Route 1 (/).
 * Reads BSC Testnet (97) state directly even when disconnected.
 */
export function DeskShell() {
  const [filter, setFilter] = useState<FacilityFilter>("ALL");
  const [selectedFacilityId, setSelectedFacilityId] = useState<number | null>(
    null
  );
  const [decrypted, setDecrypted] = useState(false);
  const [decrypting, setDecrypting] = useState(false);
  const [decryptedMap, setDecryptedMap] = useState<
    Record<string, DecryptedPositionValues>
  >({});
  const [claimedRepaymentIds, setClaimedRepaymentIds] = useState<
    Record<string, boolean>
  >({});
  const [issuerRepayPrefill, setIssuerRepayPrefill] = useState<
    Record<number, { raw: bigint; exactStr: string }>
  >({});
  const [shieldModalOpen, setShieldModalOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [auditorTarget, setAuditorTarget] = useState<{
    id: number;
    name: string;
    ticketId?: number;
  } | null>(null);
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

  // Select the first live facility once loaded (Facility #0 Atlas Logistics).
  useEffect(() => {
    if (selectedFacilityId === null && facilities.length > 0) {
      setSelectedFacilityId(facilities[0].id);
    }
  }, [facilities, selectedFacilityId]);

  // Clear local plaintext view whenever the wallet address changes.
  useEffect(() => {
    setDecrypted(false);
    setDecryptedMap({});
    setClaimedRepaymentIds({});
    setIssuerRepayPrefill({});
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
    }
  };

  const fheLabel =
    fheStatus === "ready"
      ? "Ready"
      : fheStatus === "single-thread"
        ? "Single-thread"
        : fheStatus === "loading"
          ? "Loading..."
          : "Error";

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
          <div className="w-full px-5 pb-9 pt-10 sm:px-8 lg:px-12 xl:px-16 lg:pb-11 lg:pt-12">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-[780px]">
                <h1 className="font-serif text-[clamp(2.5rem,4vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.025em] text-ink-primary">
                  Confidential credit bookbuilding
                </h1>
                <p className="mt-3 max-w-[64ch] text-[1rem] leading-relaxed text-ink-secondary">
                  Ticket commitments, issuer target principal, and max APR
                  ceiling stay encrypted on-chain. Only yield tranche tiers and
                  the 1-bit maturity solvency flag are public.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <span className="inline-flex h-10 items-center gap-2 rounded-[4px] border border-border-subtle bg-bg-surface px-4 text-[0.8125rem] font-medium text-ink-secondary">
                  {fheStatus === "error" ? (
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 text-status-danger"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldCheck
                      className={
                        fheStatus === "ready" || fheStatus === "single-thread"
                          ? "h-4 w-4 shrink-0 text-status-ok"
                          : "h-4 w-4 shrink-0 text-ink-muted"
                      }
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    FHEVM WASM:{" "}
                    <strong className="font-semibold text-ink-primary">
                      {fheLabel}
                    </strong>
                  </span>
                  {fheStatus === "error" ? (
                    <button
                      type="button"
                      onClick={retryFhe}
                      className="ms-1 font-semibold text-accent underline underline-offset-4"
                    >
                      Retry
                    </button>
                  ) : null}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full px-5 pb-20 pt-8 sm:px-8 lg:px-12 xl:px-16 lg:pt-10">
          {/* Non-blocking status notice for live transactions & errors */}
          {statusNotice || fheError ? (
            <div
              role="status"
              className="mb-6 flex flex-wrap items-center justify-between gap-2 border-l-2 border-brass bg-bg-inset px-4 py-3 text-sm text-ink-secondary"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span>{statusNotice?.message || fheError}</span>
                {statusNotice?.txHash ? (
                  <a
                    href={getBscScanUrl("tx", statusNotice.txHash, CHAIN_ID)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-accent underline underline-offset-4"
                  >
                    <span>View on BscScan</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="font-semibold text-ink-primary underline underline-offset-4"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {/* Fluid Master-Detail Clearing Desk */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(360px,0.34fr)_minmax(0,0.66fr)] lg:items-start xl:gap-12">
            <FacilitiesDirectory
              facilities={facilities}
              selectedFacilityId={selectedFacility?.id ?? null}
              filter={filter}
              uiState={uiState}
              errorMessage={errorMessage}
              onFilterChange={setFilter}
              onSelectFacility={setSelectedFacilityId}
              onRetry={() => void refetch()}
            />

            <OrderDesk
              facility={selectedFacility}
              wallet={wallet}
              fheStatus={fheStatus}
              uiState={uiState}
              errorMessage={errorMessage}
              txPending={actions.txPending}
              activeStepLabel={actions.activeStepLabel}
              railStatuses={actions.railStatuses}
              onConnectWallet={() => setWalletModalOpen(true)}
              onOpenShieldModal={() => setShieldModalOpen(true)}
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
              onCreateFacility={() => setCreateModalOpen(true)}
              onDrawDown={(id) => void actions.drawProceeds(id)}
              prefilledRepayAmount={
                selectedFacility
                  ? issuerRepayPrefill[selectedFacility.id]?.exactStr
                  : undefined
              }
              onDecryptIssuerTotals={(id) => {
                const target = facilities.find((f) => f.id === id);
                if (!target) return;
                void actions.decryptIssuerTotals(target).then((res) => {
                  if (res) {
                    const exactStr = formatUnits(
                      res.totalRepaymentOwedRaw,
                      TOKEN_DECIMALS
                    );
                    setIssuerRepayPrefill((prev) => ({
                      ...prev,
                      [id]: { raw: res.totalRepaymentOwedRaw, exactStr },
                    }));
                    announce(
                      `Facility #${id} decrypted: Raised ${formatUsd(res.totalRaisedUsd, 2)}, Interest ${formatUsd(res.totalInterestUsd, 2)}, Exact owed ${exactStr} cUSDC (auto-filled).`
                    );
                  }
                });
              }}
              onRepayFacility={(id, amountStr) => {
                if (!amountStr) {
                  announce(
                    "Enter the exact decrypted repayment amount (up to 6 decimals) in USD before submitting."
                  );
                  return;
                }
                const cleaned = amountStr.trim().replace(/,/g, "");
                const prefill = issuerRepayPrefill[id];
                const payload =
                  prefill && cleaned === prefill.exactStr
                    ? prefill.raw
                    : cleaned;
                void actions.repayFacility(id, payload);
              }}
              onPublishSolvency={(id) => {
                const target = facilities.find((f) => f.id === id);
                if (!target?.repaidFlagHandle) {
                  announce(
                    "No repaidFlag handle published for this facility yet."
                  );
                  return;
                }
                void actions.verifyPublicSolvency(id, target.repaidFlagHandle);
              }}
              onCancelExpired={(id) => void actions.cancelFacility(id)}
              onRetry={() => void refetch()}
            />
          </div>

          {/* Bottom Full-Width Private Ledger: My Tickets & Allocations */}
          <div className="mt-12 lg:mt-16">
            <MyPositionsTable
              positions={enrichedPositions}
              connected={wallet.connected}
              decrypted={decrypted}
              decrypting={decrypting}
              txPending={actions.txPending}
              uiState={uiState === "loading" ? "loading" : "populated"}
              errorMessage={errorMessage}
              onConnectWallet={() => setWalletModalOpen(true)}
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
                    setClaimedRepaymentIds((prev) => ({
                      ...prev,
                      [pos.id]: true,
                    }));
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
                setAuditorTarget({ id, name, ticketId });
              }}
              onRetry={() => void refetch()}
            />
          </div>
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

      <CreateFacilityModal
        open={createModalOpen}
        txPending={actions.txPending}
        stepLabel={actions.activeStepLabel}
        onClose={() => setCreateModalOpen(false)}
        onCreate={(input) => {
          void actions.createFacility(input).then((ok) => {
            if (ok) setCreateModalOpen(false);
          });
        }}
      />

      <AuditorModal
        open={auditorTarget !== null}
        facilityId={auditorTarget?.id ?? null}
        facilityName={auditorTarget?.name ?? ""}
        txPending={actions.txPending}
        onClose={() => setAuditorTarget(null)}
        onGrantAccess={(facilityId, auditorAddress) => {
          const targetFac = facilities.find((f) => f.id === facilityId);
          const isIssuer =
            Boolean(wallet.address) &&
            targetFac?.issuerAddress.toLowerCase() ===
              wallet.address?.toLowerCase();
          void actions
            .grantAuditAccess(
              facilityId,
              auditorAddress,
              isIssuer,
              auditorTarget?.ticketId
            )
            .then((ok) => {
              if (ok) setAuditorTarget(null);
            });
        }}
      />
    </div>
  );
}
