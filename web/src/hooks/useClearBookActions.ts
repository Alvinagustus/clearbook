"use client";

import { useCallback, useState } from "react";
import { formatUnits, parseUnits, type Hash } from "viem";
import {
  useAccount,
  useConnect,
  useDisconnect,
  usePublicClient,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import {
  CHAIN_ID,
  CLEARBOOK_ADDRESS,
  CUSDC_ADDRESS,
  USDC_MOCK_ADDRESS,
} from "@/lib/contracts/addresses";
import { CLEARBOOK_ABI } from "@/lib/contracts/ClearBook.abi";
import { ERC20_MOCK_ABI, ERC7984_ABI } from "@/lib/contracts/tokenAbis";
import { TOKEN_DECIMALS, ZERO_HANDLE } from "@/lib/proofData";
import { parseFheBool } from "@/lib/utils";
import { useClearBookFhe } from "@/components/Providers";
import type {
  ExecutionRailStep,
  FacilitySummary,
  LenderPosition,
} from "@/types/clearbook";

const ERROR_MESSAGES: Record<string, string> = {
  AlreadyClaimed: "This claim or withdrawal has already been executed.",
  BookClosed: "The bookbuilding deadline for this facility has passed.",
  BookFull: "This facility has reached the 8-ticket maximum.",
  FacilityNotFound: "Facility was not found on-chain.",
  GracePeriodNotElapsed:
    "Non-issuers must wait until closeTime + gracePeriod to cancel.",
  InvalidCloseTime: "Book close time must be in the future.",
  InvalidGracePeriod: "Grace period must be between 1 hour and 30 days.",
  InvalidState: "This action is not valid in the facility's current state.",
  InvalidTenor: "Tenor must be between 1 and 365 days.",
  InvalidTicketId: "Ticket ID was not found on this facility.",
  InvalidTierIndex: "Selected yield tranche index is out of range.",
  InvalidTierRates:
    "Tier rates must be strictly ascending and at most 20.00% APR.",
  NoTicketsSubmitted: "At least one ticket is required before clearing.",
  Unauthorized: "Only the authorized issuer or ticket lender can call this.",
  ZeroAddress: "Enter a valid non-zero EVM address.",
};

const NO_WALLET_MESSAGE =
  "No browser wallet detected. Install MetaMask or Rabby to connect on BSC Testnet.";

export function formatWeb3Error(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/user rejected|user denied|rejected the request/i.test(raw)) {
    return "Transaction or signature rejected in wallet.";
  }
  if (/provider not found/i.test(raw)) {
    return NO_WALLET_MESSAGE;
  }
  for (const [name, friendly] of Object.entries(ERROR_MESSAGES)) {
    if (raw.includes(name)) return friendly;
  }
  if (/insufficient funds/i.test(raw)) {
    return "Insufficient tBNB for gas on BSC Testnet.";
  }
  const cleaned = raw
    .split(/(?:\r?\n)+\s*(?:Version:|Details:|Docs:|Request Arguments:|Contract Call:)/i)[0]
    .replace(/\s*(?:Version:\s*@?wagmi[^\n]*|Version:\s*viem[^\n]*|Details:[\s\S]*)$/i, "")
    .trim();
  const message = cleaned || "Wallet request failed. Try again.";
  if (message.length > 180) {
    return `${message.slice(0, 177)}...`;
  }
  return message;
}

export interface DecryptedPositionValues {
  committedUsd: number;
  filledUsd: number;
  refundUsd: number;
  couponUsd: number;
  repaymentClaimed: boolean;
}

export interface DecryptedIssuerTotals {
  totalRaisedUsd: number;
  totalInterestUsd: number;
  totalRepaymentOwedUsd: number;
  totalRepaymentOwedRaw: bigint;
}

export interface AuditedFacilityValues {
  targetPrincipalUsd: number | null;
  maxRatePct: number | null;
  raisedUsd: number | null;
  interestUsd: number | null;
  repaymentUsd: number | null;
}

export interface AuditedTicketValues {
  lender: `0x${string}`;
  tierIndex: number;
  committedUsd: number | null;
  filledUsd: number | null;
  refundedUsd: number | null;
  repaymentClaimed: boolean | null;
}

const FACILITY_AUDITOR_DENIED_MESSAGE =
  "This wallet does not have auditor access for this loan. Ask the borrower to click Share with auditor first.";
const TICKET_AUDITOR_DENIED_MESSAGE =
  "This wallet does not have auditor access for this offer. Ask the lender to click Share with auditor first.";

function collectUniqueClearBookInputs(
  handles: readonly (string | undefined)[]
): { encryptedValue: `0x${string}`; contractAddress: `0x${string}` }[] {
  const seen = new Set<string>();
  const inputs: {
    encryptedValue: `0x${string}`;
    contractAddress: `0x${string}`;
  }[] = [];
  for (const handle of handles) {
    if (!handle || handle === ZERO_HANDLE || seen.has(handle)) continue;
    seen.add(handle);
    inputs.push({
      encryptedValue: handle as `0x${string}`,
      contractAddress: CLEARBOOK_ADDRESS,
    });
  }
  return inputs;
}

function decodeClearUsd(
  results: Record<`0x${string}`, unknown>,
  handle: string | undefined
): number | null {
  if (!handle || handle === ZERO_HANDLE) return null;
  const raw = results[handle as `0x${string}`];
  if (raw === undefined) return null;
  return Number(
    formatUnits(BigInt(raw as bigint | string | number), TOKEN_DECIMALS)
  );
}

function isAuditAccessDeniedError(err: unknown): boolean {
  if (err && typeof err === "object") {
    const name = (err as { name?: unknown }).name;
    const code = (err as { code?: unknown }).code;
    if (name === "NotEntitledError" || code === "NOT_ENTITLED") {
      return true;
    }
  }
  const raw = err instanceof Error ? err.message : String(err);
  return /not entitled|not authorized|unauthorized|forbidden|persistallowed|acl permission|lack(?:s)? acl|is not allowed|403/i.test(
    raw
  );
}

export interface CreateFacilityInput {
  name: string;
  tierRatesBps: readonly [number, number, number, number, number];
  tenorDays: number;
  closeHoursFromNow: number;
  graceHours: number;
  targetPrincipalUsd: number;
  maxRateBps: number;
}

interface ActionCallbacks {
  refetch: () => Promise<void>;
  onNotice: (message: string, txHash?: Hash) => void;
  setDecryptedCUsdcUsd: (value: number | undefined) => void;
  setPublicRepaid: (facilityId: number, value: boolean) => void;
}

export function useClearBookActions({
  refetch,
  onNotice,
  setDecryptedCUsdcUsd,
  setPublicRepaid,
}: ActionCallbacks) {
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient({ chainId: CHAIN_ID });
  const { sdk, fheStatus } = useClearBookFhe();

  const [txPending, setTxPending] = useState(false);
  const [activeStepLabel, setActiveStepLabel] = useState<string | null>(null);
  const [railStatuses, setRailStatuses] = useState<
    Record<ExecutionRailStep["id"], ExecutionRailStep["status"]>
  >({
    operator: "idle",
    encrypt: "idle",
    submit: "idle",
  });

  const requireWalletOnTestnet = useCallback((): `0x${string}` => {
    if (!isConnected || !address) {
      throw new Error("Connect a wallet before submitting transactions.");
    }
    if (chainId !== CHAIN_ID) {
      throw new Error("Switch your wallet network to BSC Testnet (97).");
    }
    return address;
  }, [isConnected, address, chainId]);

  const requireSdk = useCallback(() => {
    if (!sdk) {
      throw new Error(
        fheStatus === "error"
          ? "Zama FHEVM SDK failed to initialize. Retry after refreshing."
          : "Zama FHEVM WASM module is still loading. Try again shortly."
      );
    }
    return sdk;
  }, [sdk, fheStatus]);

  const waitReceipt = useCallback(
    async (hash: Hash) => {
      if (!publicClient) return;
      try {
        const receipt = await publicClient.waitForTransactionReceipt({
          hash,
          pollingInterval: 2_000,
          timeout: 45_000,
        });
        if (receipt.status === "reverted") {
          throw new Error(
            `Transaction reverted on-chain (${hash.slice(0, 10)}...).`
          );
        }
        return receipt;
      } catch (err) {
        // Fallback single check in case the RPC polling timed out right as it confirmed.
        try {
          const direct = await publicClient.getTransactionReceipt({ hash });
          if (direct) {
            if (direct.status === "reverted") {
              throw new Error(
                `Transaction reverted on-chain (${hash.slice(0, 10)}...).`
              );
            }
            return direct;
          }
        } catch {
          // Ignore fallback error and surface original error below.
        }
        throw err;
      }
    },
    [publicClient]
  );

  const connectWithConnector = useCallback(
    (
      connector: (typeof connectors)[number],
      onConnectError?: (message: string) => void
    ) => {
      connect(
        { connector },
        {
          onError: (err) => {
            const msg = formatWeb3Error(err);
            onNotice(msg);
            onConnectError?.(msg);
          },
        }
      );
    },
    [connect, onNotice]
  );

  const connectWallet = useCallback(() => {
    const hasWindowEthereum =
      typeof window !== "undefined" &&
      Boolean((window as { ethereum?: unknown }).ethereum);
    const eip6963Connectors = connectors.filter(
      (c) => c.type === "injected" && c.id !== "injected"
    );
    const otherConnectors = connectors.filter((c) => c.id !== "injected");
    const fallbackInjected = connectors.find((c) => c.id === "injected");

    const targetConnector =
      eip6963Connectors[0] ??
      otherConnectors[0] ??
      (hasWindowEthereum ? fallbackInjected : undefined);

    if (!targetConnector) {
      onNotice(NO_WALLET_MESSAGE);
      return;
    }
    connect(
      { connector: targetConnector },
      {
        onError: (err) => onNotice(formatWeb3Error(err)),
      }
    );
  }, [connect, connectors, onNotice]);

  const disconnectWallet = useCallback(() => {
    disconnect();
    setDecryptedCUsdcUsd(undefined);
    setRailStatuses({ operator: "idle", encrypt: "idle", submit: "idle" });
    onNotice("Wallet disconnected.");
  }, [disconnect, setDecryptedCUsdcUsd, onNotice]);

  const switchToTestnet = useCallback(async () => {
    try {
      await switchChainAsync({ chainId: CHAIN_ID });
      onNotice("Switched network to BSC Testnet (97).");
    } catch (err) {
      onNotice(formatWeb3Error(err));
    }
  }, [switchChainAsync, onNotice]);

  const ensureOperator = useCallback(
    async (userAddress: `0x${string}`) => {
      if (!publicClient) return;
      const isOp = await publicClient.readContract({
        address: CUSDC_ADDRESS,
        abi: ERC7984_ABI,
        functionName: "isOperator",
        args: [userAddress, CLEARBOOK_ADDRESS],
      });
      if (isOp) return;

      const until = Math.floor(Date.now() / 1000) + 86_400;
      setActiveStepLabel("Approve lending desk in wallet...");
      const hash = await writeContractAsync({
        address: CUSDC_ADDRESS,
        abi: ERC7984_ABI,
        functionName: "setOperator",
        args: [CLEARBOOK_ADDRESS, until],
      });
      setActiveStepLabel("Confirming approval on BNB Chain...");
      await waitReceipt(hash);
      return hash;
    },
    [publicClient, writeContractAsync, waitReceipt]
  );

  const setOperator = useCallback(async () => {
    setTxPending(true);
    setRailStatuses({ operator: "active", encrypt: "idle", submit: "idle" });
    try {
      const user = requireWalletOnTestnet();
      const until = Math.floor(Date.now() / 1000) + 86_400;
      setActiveStepLabel("Approve lending desk in wallet...");
      const hash = await writeContractAsync({
        address: CUSDC_ADDRESS,
        abi: ERC7984_ABI,
        functionName: "setOperator",
        args: [CLEARBOOK_ADDRESS, until],
      });
      setActiveStepLabel("Confirming approval on BNB Chain...");
      await waitReceipt(hash);
      setRailStatuses({ operator: "done", encrypt: "active", submit: "idle" });
      onNotice("Lending desk approved for 24 hours.", hash);
      await refetch();
    } catch (err) {
      setRailStatuses({ operator: "error", encrypt: "idle", submit: "idle" });
      onNotice(formatWeb3Error(err));
    } finally {
      setTxPending(false);
      setActiveStepLabel(null);
    }
  }, [requireWalletOnTestnet, writeContractAsync, waitReceipt, onNotice, refetch]);

  const mintUsdc = useCallback(
    async (amountUsd = 100_000) => {
      setTxPending(true);
      try {
        const user = requireWalletOnTestnet();
        const amountUnits = parseUnits(String(amountUsd), TOKEN_DECIMALS);
        setActiveStepLabel("Step 1/1: Minting test USDCMock...");
        const hash = await writeContractAsync({
          address: USDC_MOCK_ADDRESS,
          abi: ERC20_MOCK_ABI,
          functionName: "mint",
          args: [user, amountUnits],
        });
        await waitReceipt(hash);
        onNotice(`Minted $${amountUsd.toLocaleString()} test USDCMock.`, hash);
        await refetch();
      } catch (err) {
        onNotice(formatWeb3Error(err));
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [requireWalletOnTestnet, writeContractAsync, waitReceipt, onNotice, refetch]
  );

  const shieldUsdc = useCallback(
    async (amountUsd: number, mintFirst = false) => {
      setTxPending(true);
      try {
        const user = requireWalletOnTestnet();
        const amountUnits = parseUnits(String(amountUsd), TOKEN_DECIMALS);

        if (mintFirst) {
          setActiveStepLabel("Step 1/3: Minting test USDCMock...");
          const mintHash = await writeContractAsync({
            address: USDC_MOCK_ADDRESS,
            abi: ERC20_MOCK_ABI,
            functionName: "mint",
            args: [user, amountUnits],
          });
          await waitReceipt(mintHash);
        }

        const currentAllowance = publicClient
          ? await publicClient.readContract({
              address: USDC_MOCK_ADDRESS,
              abi: ERC20_MOCK_ABI,
              functionName: "allowance",
              args: [user, CUSDC_ADDRESS],
            })
          : 0n;

        if (currentAllowance < amountUnits) {
          setActiveStepLabel(
            mintFirst
              ? "Step 2/3: Approving cUSDCMock wrapper..."
              : "Step 1/2: Approving cUSDCMock wrapper..."
          );
          const approveHash = await writeContractAsync({
            address: USDC_MOCK_ADDRESS,
            abi: ERC20_MOCK_ABI,
            functionName: "approve",
            args: [CUSDC_ADDRESS, amountUnits],
          });
          await waitReceipt(approveHash);
        }

        setActiveStepLabel(
          mintFirst
            ? "Step 3/3: Wrapping USDCMock into cUSDCMock..."
            : "Step 2/2: Wrapping USDCMock into cUSDCMock..."
        );
        const wrapHash = await writeContractAsync({
          address: CUSDC_ADDRESS,
          abi: ERC7984_ABI,
          functionName: "wrap",
          args: [user, amountUnits],
        });
        await waitReceipt(wrapHash);
        onNotice(
          `Wrapped $${amountUsd.toLocaleString()} USDCMock into encrypted cUSDCMock.`,
          wrapHash
        );
        await refetch();
        return true;
      } catch (err) {
        onNotice(formatWeb3Error(err));
        return false;
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [
      requireWalletOnTestnet,
      publicClient,
      writeContractAsync,
      waitReceipt,
      onNotice,
      refetch,
    ]
  );

  const submitTicket = useCallback(
    async (facilityId: number, tierIndex: number, amountUsd: number) => {
      setTxPending(true);
      setRailStatuses({ operator: "active", encrypt: "idle", submit: "idle" });
      try {
        const user = requireWalletOnTestnet();
        const activeSdk = requireSdk();

        await ensureOperator(user);
        setRailStatuses({ operator: "done", encrypt: "active", submit: "idle" });

        setActiveStepLabel(
          "Encrypting commitment in browser WASM (first run loads Zama TFHE key)..."
        );
        const amountUnits = parseUnits(String(amountUsd), TOKEN_DECIMALS);
        const encrypted = await activeSdk.encrypt({
          values: [{ type: "euint64", value: amountUnits }],
          contractAddress: CLEARBOOK_ADDRESS,
          userAddress: user,
        });
        setRailStatuses({ operator: "done", encrypt: "done", submit: "active" });

        setActiveStepLabel("Submitting sealed ticket on BSC Testnet...");
        const hash = await writeContractAsync({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "submitTicket",
          args: [
            BigInt(facilityId),
            tierIndex,
            encrypted.encryptedValues[0],
            encrypted.inputProof,
          ],
        });
        await waitReceipt(hash);
        setRailStatuses({ operator: "done", encrypt: "done", submit: "done" });
        onNotice(
          `Submitted sealed ticket on Facility #${facilityId} (tier #${tierIndex}).`,
          hash
        );
        await refetch();
      } catch (err) {
        setRailStatuses((prev) => ({
          operator: prev.operator === "active" ? "error" : prev.operator,
          encrypt: prev.encrypt === "active" ? "error" : prev.encrypt,
          submit: prev.submit === "active" ? "error" : prev.submit,
        }));
        onNotice(formatWeb3Error(err));
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [
      requireWalletOnTestnet,
      requireSdk,
      ensureOperator,
      writeContractAsync,
      waitReceipt,
      onNotice,
      refetch,
    ]
  );

  const createFacility = useCallback(
    async (input: CreateFacilityInput) => {
      setTxPending(true);
      try {
        const user = requireWalletOnTestnet();
        const activeSdk = requireSdk();
        const targetUnits = parseUnits(
          String(input.targetPrincipalUsd),
          TOKEN_DECIMALS
        );

        setActiveStepLabel("Encrypting target principal & APR ceiling...");
        const encrypted = await activeSdk.encrypt({
          values: [
            { type: "euint64", value: targetUnits },
            { type: "euint16", value: BigInt(input.maxRateBps) },
          ],
          contractAddress: CLEARBOOK_ADDRESS,
          userAddress: user,
        });

        const now = Math.floor(Date.now() / 1000);
        const closeTime = BigInt(now + Math.max(1, input.closeHoursFromNow) * 3600);
        const gracePeriod = BigInt(Math.max(1, input.graceHours) * 3600);

        setActiveStepLabel("Creating confidential facility on-chain...");
        const hash = await writeContractAsync({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "createFacility",
          args: [
            input.name.trim(),
            [...input.tierRatesBps] as [number, number, number, number, number],
            input.tenorDays,
            closeTime,
            gracePeriod,
            encrypted.encryptedValues[0],
            encrypted.encryptedValues[1],
            encrypted.inputProof,
          ],
        });
        await waitReceipt(hash);
        onNotice(`Created confidential facility "${input.name.trim()}".`, hash);
        await refetch();
        return true;
      } catch (err) {
        onNotice(formatWeb3Error(err));
        return false;
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [
      requireWalletOnTestnet,
      requireSdk,
      writeContractAsync,
      waitReceipt,
      onNotice,
      refetch,
    ]
  );

  const clearBook = useCallback(
    async (facilityId: number) => {
      setTxPending(true);
      try {
        requireWalletOnTestnet();
        setActiveStepLabel("Executing synchronous FHE book clearing...");
        const hash = await writeContractAsync({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "clearBook",
          args: [BigInt(facilityId)],
        });
        await waitReceipt(hash);
        onNotice(`Cleared Facility #${facilityId} synchronously in FHE.`, hash);
        await refetch();
      } catch (err) {
        onNotice(formatWeb3Error(err));
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [requireWalletOnTestnet, writeContractAsync, waitReceipt, onNotice, refetch]
  );

  const drawProceeds = useCallback(
    async (facilityId: number) => {
      setTxPending(true);
      try {
        requireWalletOnTestnet();
        setActiveStepLabel("Drawing raised principal...");
        const hash = await writeContractAsync({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "drawProceeds",
          args: [BigInt(facilityId)],
        });
        await waitReceipt(hash);
        onNotice(`Drew raised principal for Facility #${facilityId}.`, hash);
        await refetch();
      } catch (err) {
        onNotice(formatWeb3Error(err));
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [requireWalletOnTestnet, writeContractAsync, waitReceipt, onNotice, refetch]
  );

  const repayFacility = useCallback(
    async (facilityId: number, amountInput: string | bigint) => {
      setTxPending(true);
      try {
        const user = requireWalletOnTestnet();
        const activeSdk = requireSdk();

        let amountUnits: bigint;
        if (typeof amountInput === "bigint") {
          amountUnits = amountInput;
        } else {
          const cleaned = amountInput.trim().replace(/,/g, "");
          if (!/^\d+(\.\d{1,6})?$/.test(cleaned)) {
            throw new Error(
              "Enter an exact positive USD amount with up to 6 decimal places."
            );
          }
          amountUnits = parseUnits(cleaned, TOKEN_DECIMALS);
        }
        if (amountUnits <= 0n) {
          throw new Error("Repayment amount must be greater than zero.");
        }

        await ensureOperator(user);

        setActiveStepLabel("Hiding repayment amount...");
        const encrypted = await activeSdk.encrypt({
          values: [{ type: "euint64", value: amountUnits }],
          contractAddress: CLEARBOOK_ADDRESS,
          userAddress: user,
        });

        setActiveStepLabel("Confirm repayment in wallet...");
        const hash = await writeContractAsync({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "repayFacility",
          args: [
            BigInt(facilityId),
            encrypted.encryptedValues[0],
            encrypted.inputProof,
          ],
        });
        setActiveStepLabel("Confirming repayment on BNB Chain...");
        await waitReceipt(hash);
        onNotice(
          `Repayment submitted for Loan #${facilityId}. Click Verify repayment to confirm.`,
          hash
        );
        await refetch();
      } catch (err) {
        onNotice(formatWeb3Error(err));
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [
      requireWalletOnTestnet,
      requireSdk,
      ensureOperator,
      writeContractAsync,
      waitReceipt,
      onNotice,
      refetch,
    ]
  );

  const cancelFacility = useCallback(
    async (facilityId: number) => {
      setTxPending(true);
      try {
        requireWalletOnTestnet();
        setActiveStepLabel("Cancelling facility...");
        const hash = await writeContractAsync({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "cancelFacility",
          args: [BigInt(facilityId)],
        });
        await waitReceipt(hash);
        onNotice(`Cancelled Facility #${facilityId}.`, hash);
        await refetch();
      } catch (err) {
        onNotice(formatWeb3Error(err));
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [requireWalletOnTestnet, writeContractAsync, waitReceipt, onNotice, refetch]
  );

  const claimRefund = useCallback(
    async (pos: LenderPosition) => {
      setTxPending(true);
      try {
        requireWalletOnTestnet();
        const isCancelled = pos.facilityState === "CANCELLED";
        setActiveStepLabel(
          isCancelled ? "Claiming cancelled refund..." : "Claiming unfilled refund..."
        );
        const hash = await writeContractAsync({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: isCancelled ? "claimCancelledRefund" : "claimRefund",
          args: [BigInt(pos.facilityId), pos.ticketId ?? 0],
        });
        await waitReceipt(hash);
        onNotice(`Refund claimed for ticket #${pos.ticketId ?? 0}.`, hash);
        await refetch();
      } catch (err) {
        onNotice(formatWeb3Error(err));
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [requireWalletOnTestnet, writeContractAsync, waitReceipt, onNotice, refetch]
  );

  const claimRepayment = useCallback(
    async (pos: LenderPosition) => {
      setTxPending(true);
      try {
        requireWalletOnTestnet();
        setActiveStepLabel("Claiming principal + accrued coupon...");
        const hash = await writeContractAsync({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "claimRepayment",
          args: [BigInt(pos.facilityId), pos.ticketId ?? 0],
        });
        await waitReceipt(hash);
        onNotice(`Repayment claimed for ticket #${pos.ticketId ?? 0}.`, hash);
        await refetch();
        return true;
      } catch (err) {
        onNotice(formatWeb3Error(err));
        return false;
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [requireWalletOnTestnet, writeContractAsync, waitReceipt, onNotice, refetch]
  );

  const grantAuditAccess = useCallback(
    async (
      facilityId: number,
      auditorAddress: string,
      isIssuerForFacility: boolean,
      ticketId?: number
    ) => {
      setTxPending(true);
      try {
        requireWalletOnTestnet();
        setActiveStepLabel("Granting scoped audit ACL on-chain...");
        const hash = isIssuerForFacility
          ? await writeContractAsync({
              address: CLEARBOOK_ADDRESS,
              abi: CLEARBOOK_ABI,
              functionName: "grantFacilityAuditAccess",
              args: [BigInt(facilityId), auditorAddress as `0x${string}`],
            })
          : await writeContractAsync({
              address: CLEARBOOK_ADDRESS,
              abi: CLEARBOOK_ABI,
              functionName: "grantTicketAuditAccess",
              args: [
                BigInt(facilityId),
                ticketId ?? 0,
                auditorAddress as `0x${string}`,
              ],
            });
        await waitReceipt(hash);
        onNotice(
          `Granted read-only audit access on Facility #${facilityId} to ${auditorAddress.slice(0, 6)}...${auditorAddress.slice(-4)}.`,
          hash
        );
        return true;
      } catch (err) {
        onNotice(formatWeb3Error(err));
        return false;
      } finally {
        setTxPending(false);
        setActiveStepLabel(null);
      }
    },
    [requireWalletOnTestnet, writeContractAsync, waitReceipt, onNotice]
  );

  const decryptMyPositions = useCallback(
    async (
      positions: readonly LenderPosition[],
      cUsdcBalanceHandle: `0x${string}` | null
    ): Promise<Record<string, DecryptedPositionValues> | null> => {
      try {
        requireWalletOnTestnet();
        const activeSdk = requireSdk();

        const inputs: { encryptedValue: `0x${string}`; contractAddress: `0x${string}` }[] =
          [];
        const seen = new Set<string>();
        const pushUnique = (
          handle: string | undefined,
          contractAddress: `0x${string}`
        ) => {
          if (!handle || handle === ZERO_HANDLE || seen.has(handle)) return;
          seen.add(handle);
          inputs.push({
            encryptedValue: handle as `0x${string}`,
            contractAddress,
          });
        };

        if (cUsdcBalanceHandle && cUsdcBalanceHandle !== ZERO_HANDLE) {
          pushUnique(cUsdcBalanceHandle, CUSDC_ADDRESS);
        }
        for (const p of positions) {
          pushUnique(p.commitmentHandle, CLEARBOOK_ADDRESS);
          pushUnique(p.filledHandle, CLEARBOOK_ADDRESS);
          pushUnique(p.refundHandle, CLEARBOOK_ADDRESS);
          pushUnique(p.repaymentClaimedHandle, CLEARBOOK_ADDRESS);
        }

        if (inputs.length === 0) {
          onNotice("No non-zero ciphertext handles found to decrypt.");
          return {};
        }

        const results = await activeSdk.decryption.decryptValues(inputs);

        if (cUsdcBalanceHandle && results[cUsdcBalanceHandle] !== undefined) {
          const rawBal = BigInt(results[cUsdcBalanceHandle] as bigint | string | number);
          setDecryptedCUsdcUsd(Number(formatUnits(rawBal, TOKEN_DECIMALS)));
        }

        const mapped: Record<string, DecryptedPositionValues> = {};
        for (const p of positions) {
          const commRaw =
            p.commitmentHandle !== ZERO_HANDLE &&
            results[p.commitmentHandle as `0x${string}`] !== undefined
              ? BigInt(
                  results[p.commitmentHandle as `0x${string}`] as
                    | bigint
                    | string
                    | number
                )
              : 0n;
          const fillRaw =
            p.filledHandle !== ZERO_HANDLE &&
            results[p.filledHandle as `0x${string}`] !== undefined
              ? BigInt(
                  results[p.filledHandle as `0x${string}`] as
                    | bigint
                    | string
                    | number
                )
              : 0n;
          const refRaw =
            p.refundHandle !== ZERO_HANDLE &&
            results[p.refundHandle as `0x${string}`] !== undefined
              ? BigInt(
                  results[p.refundHandle as `0x${string}`] as
                    | bigint
                    | string
                    | number
                )
              : 0n;
          const couponRaw =
            fillRaw > 0n && p.tenorDays
              ? (fillRaw * BigInt(p.trancheBps) * BigInt(p.tenorDays)) /
                3_650_000n
              : 0n;
          const claimedVal =
            p.repaymentClaimedHandle &&
            p.repaymentClaimedHandle !== ZERO_HANDLE
              ? results[p.repaymentClaimedHandle as `0x${string}`]
              : undefined;

          mapped[p.id] = {
            committedUsd: Number(formatUnits(commRaw, TOKEN_DECIMALS)),
            filledUsd: Number(formatUnits(fillRaw, TOKEN_DECIMALS)),
            refundUsd: Number(formatUnits(refRaw, TOKEN_DECIMALS)),
            couponUsd: Number(formatUnits(couponRaw, TOKEN_DECIMALS)),
            repaymentClaimed: parseFheBool(claimedVal),
          };
        }

        onNotice("Decrypted positions locally via EIP-712 permit.");
        return mapped;
      } catch (err) {
        onNotice(formatWeb3Error(err));
        return null;
      }
    },
    [requireWalletOnTestnet, requireSdk, setDecryptedCUsdcUsd, onNotice]
  );

  const decryptIssuerTotals = useCallback(
    async (facility: FacilitySummary): Promise<DecryptedIssuerTotals | null> => {
      try {
        requireWalletOnTestnet();
        const activeSdk = requireSdk();
        const inputs = [
          facility.raisedPrincipalHandle,
          facility.totalInterestOwedHandle,
          facility.totalRepaymentOwedHandle,
        ]
          .filter((h): h is string => Boolean(h && h !== ZERO_HANDLE))
          .map((h) => ({
            encryptedValue: h as `0x${string}`,
            contractAddress: CLEARBOOK_ADDRESS,
          }));

        if (inputs.length === 0) {
          onNotice("No cleared totals available to decrypt yet.");
          return null;
        }

        const results = await activeSdk.decryption.decryptValues(inputs);
        const raisedRaw = BigInt(
          (results[facility.raisedPrincipalHandle as `0x${string}`] ?? 0n) as
            | bigint
            | string
            | number
        );
        const interestRaw = facility.totalInterestOwedHandle
          ? BigInt(
              (results[facility.totalInterestOwedHandle as `0x${string}`] ??
                0n) as bigint | string | number
            )
          : 0n;
        const owedRaw = facility.totalRepaymentOwedHandle
          ? BigInt(
              (results[facility.totalRepaymentOwedHandle as `0x${string}`] ??
                0n) as bigint | string | number
            )
          : raisedRaw + interestRaw;

        onNotice("Decrypted issuer clearing totals locally.");
        return {
          totalRaisedUsd: Number(formatUnits(raisedRaw, TOKEN_DECIMALS)),
          totalInterestUsd: Number(formatUnits(interestRaw, TOKEN_DECIMALS)),
          totalRepaymentOwedUsd: Number(formatUnits(owedRaw, TOKEN_DECIMALS)),
          totalRepaymentOwedRaw: owedRaw,
        };
      } catch (err) {
        onNotice(formatWeb3Error(err));
        return null;
      }
    },
    [requireWalletOnTestnet, requireSdk, onNotice]
  );

  const decryptAsFacilityAuditor = useCallback(
    async (facility: FacilitySummary): Promise<AuditedFacilityValues> => {
      try {
        requireWalletOnTestnet();
        const activeSdk = requireSdk();
        if (!publicClient) {
          throw new Error("Network client is unavailable. Try again.");
        }

        const handles = await publicClient.readContract({
          address: CLEARBOOK_ADDRESS,
          abi: CLEARBOOK_ABI,
          functionName: "getFacilityHandles",
          args: [BigInt(facility.id)],
        });

        const isCleared =
          facility.state !== "OPEN" && facility.state !== "CANCELLED";

        const inputs = collectUniqueClearBookInputs(
          isCleared
            ? [
                handles.targetPrincipal,
                handles.maxRateBps,
                handles.totalRaised,
                handles.totalInterestOwed,
                handles.totalRepaymentOwed,
              ]
            : [handles.targetPrincipal, handles.maxRateBps]
        );

        if (inputs.length === 0) {
          return {
            targetPrincipalUsd: null,
            maxRatePct: null,
            raisedUsd: null,
            interestUsd: null,
            repaymentUsd: null,
          };
        }

        const results = await activeSdk.decryption.decryptValues(inputs);
        const maxRateRaw =
          handles.maxRateBps && handles.maxRateBps !== ZERO_HANDLE
            ? results[handles.maxRateBps as `0x${string}`]
            : undefined;

        return {
          targetPrincipalUsd: decodeClearUsd(results, handles.targetPrincipal),
          maxRatePct:
            maxRateRaw !== undefined
              ? Number(BigInt(maxRateRaw as bigint | string | number)) / 100
              : null,
          raisedUsd: isCleared
            ? decodeClearUsd(results, handles.totalRaised)
            : null,
          interestUsd: isCleared
            ? decodeClearUsd(results, handles.totalInterestOwed)
            : null,
          repaymentUsd: isCleared
            ? decodeClearUsd(results, handles.totalRepaymentOwed)
            : null,
        };
      } catch (err) {
        if (isAuditAccessDeniedError(err)) {
          throw new Error(FACILITY_AUDITOR_DENIED_MESSAGE);
        }
        throw new Error(formatWeb3Error(err));
      }
    },
    [requireWalletOnTestnet, requireSdk, publicClient]
  );

  const decryptAsTicketAuditor = useCallback(
    async (
      facilityId: number,
      ticketId: number,
      isCleared: boolean
    ): Promise<AuditedTicketValues> => {
      try {
        requireWalletOnTestnet();
        const activeSdk = requireSdk();
        if (!publicClient) {
          throw new Error("Network client is unavailable. Try again.");
        }

        const [ticketView, ticketHandles] = await Promise.all([
          publicClient.readContract({
            address: CLEARBOOK_ADDRESS,
            abi: CLEARBOOK_ABI,
            functionName: "getTicket",
            args: [BigInt(facilityId), ticketId],
          }),
          publicClient.readContract({
            address: CLEARBOOK_ADDRESS,
            abi: CLEARBOOK_ABI,
            functionName: "getTicketHandles",
            args: [BigInt(facilityId), ticketId],
          }),
        ]);

        const inputs = collectUniqueClearBookInputs(
          isCleared
            ? [
                ticketHandles.committed,
                ticketHandles.filled,
                ticketHandles.refunded,
                ticketHandles.repaymentClaimed,
              ]
            : [ticketHandles.committed]
        );

        if (inputs.length === 0) {
          return {
            lender: ticketView.lender,
            tierIndex: Number(ticketView.tierIndex),
            committedUsd: null,
            filledUsd: null,
            refundedUsd: null,
            repaymentClaimed: null,
          };
        }

        const results = await activeSdk.decryption.decryptValues(inputs);
        const claimedHandle = ticketHandles.repaymentClaimed;
        const repaymentClaimed =
          isCleared &&
          claimedHandle &&
          claimedHandle !== ZERO_HANDLE &&
          results[claimedHandle as `0x${string}`] !== undefined
            ? parseFheBool(results[claimedHandle as `0x${string}`])
            : null;

        return {
          lender: ticketView.lender,
          tierIndex: Number(ticketView.tierIndex),
          committedUsd: decodeClearUsd(results, ticketHandles.committed),
          filledUsd: isCleared
            ? decodeClearUsd(results, ticketHandles.filled)
            : null,
          refundedUsd: isCleared
            ? decodeClearUsd(results, ticketHandles.refunded)
            : null,
          repaymentClaimed,
        };
      } catch (err) {
        if (isAuditAccessDeniedError(err)) {
          throw new Error(TICKET_AUDITOR_DENIED_MESSAGE);
        }
        throw new Error(formatWeb3Error(err));
      }
    },
    [requireWalletOnTestnet, requireSdk, publicClient]
  );

  const verifyPublicSolvency = useCallback(
    async (
      facilityId: number,
      repaidFlagHandle: string
    ): Promise<boolean | null> => {
      try {
        if (!repaidFlagHandle || repaidFlagHandle === ZERO_HANDLE) {
          onNotice("No repaidFlag handle published yet.");
          return null;
        }
        const activeSdk = requireSdk();
        const clear = await activeSdk.decryption.decryptPublicValues(
          [repaidFlagHandle as `0x${string}`],
          { proof: false }
        );
        const raw = clear[repaidFlagHandle as `0x${string}`];
        const boolVal = parseFheBool(raw);
        setPublicRepaid(facilityId, boolVal);
        onNotice(
          boolVal
            ? "Repayment verified on BNB Chain via Zama Relayer."
            : "Zama Relayer confirmed this loan has not been repaid yet."
        );
        return boolVal;
      } catch (err) {
        onNotice(formatWeb3Error(err));
        return null;
      }
    },
    [requireSdk, setPublicRepaid, onNotice]
  );

  return {
    txPending,
    activeStepLabel,
    railStatuses,
    connectors,
    connectWallet,
    connectWithConnector,
    disconnectWallet,
    switchToTestnet,
    setOperator,
    mintUsdc,
    shieldUsdc,
    submitTicket,
    createFacility,
    clearBook,
    drawProceeds,
    repayFacility,
    cancelFacility,
    claimRefund,
    claimRepayment,
    grantAuditAccess,
    decryptMyPositions,
    decryptIssuerTotals,
    decryptAsFacilityAuditor,
    decryptAsTicketAuditor,
    verifyPublicSolvency,
  };
}
