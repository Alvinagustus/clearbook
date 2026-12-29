export type FacilityState =
  | "OPEN"
  | "CLEARED"
  | "DRAWN"
  | "REPAID"
  | "CANCELLED";

export type SolvencyStatus = "PENDING" | "REPAID" | "DEFAULT";

export type FacilityFilter = "ALL" | "OPEN" | "ACTIVE" | "REPAID";

export type YieldTrancheBps = 600 | 750 | 900 | 1050 | 1200;

export type ThemeMode = "light" | "dark";

export type FheStatus = "ready" | "single-thread" | "loading" | "error";

export type UiState = "populated" | "loading" | "empty" | "error";

export type ProofPerspective = "public" | "eip712" | "auditor";

export interface FacilitySummary {
  id: number;
  code: string;
  name: string;
  issuerAddress: string;
  issuerLabel: string;
  tenorDays: number;
  maturityTimestamp: number;
  bookCloseTimestamp: number;
  ticketCount: number;
  maxTickets: number;
  ticketCapUsd: number;
  state: FacilityState;
  solvency: SolvencyStatus;
  repaidFlagPublished: boolean;
  /** Public yield tranche tiers in bps (e.g. 600 = 6.0%). */
  yieldTranchesBps: readonly YieldTrancheBps[];
  /** On-chain ciphertext handles for encrypted issuer parameters. */
  targetPrincipalHandle: string;
  maxRateTierHandle: string;
  clearingRateHandle: string;
  raisedPrincipalHandle: string;
  /** Optional live on-chain lifecycle flags & handles. */
  gracePeriodSeconds?: number;
  proceedsDrawn?: boolean;
  hasRepaymentSubmission?: boolean;
  totalInterestOwedHandle?: string;
  totalRepaymentOwedHandle?: string;
  repaidFlagHandle?: string;
  tierAllocatedHandles?: readonly string[];
  publicRepaidVerified?: boolean | null;
}

export interface LenderPosition {
  id: string;
  facilityId: number;
  ticketId?: number;
  tierIndex?: number;
  tenorDays?: number;
  facilityName: string;
  facilityState: FacilityState;
  trancheBps: YieldTrancheBps;
  /** Raw bytes32 ciphertext handle visible on BscScan. */
  commitmentHandle: string;
  filledHandle: string;
  refundHandle: string;
  couponHandle: string;
  repaymentClaimedHandle?: string;
  /** Decrypted values populated only after EIP-712 permit signing. */
  decryptedCommitmentUsd?: number;
  decryptedFilledUsd?: number;
  decryptedRefundUsd?: number;
  decryptedCouponUsd?: number;
  refundClaimed: boolean;
  repaymentClaimed: boolean;
  auditorGranted?: string;
}

export interface ExecutionRailStep {
  id: "operator" | "encrypt" | "submit";
  stepNumber: 1 | 2 | 3;
  label: string;
  detail: string;
  status: "idle" | "active" | "done" | "error";
}

export interface WalletSummary {
  connected: boolean;
  address?: string;
  chainId?: number;
  expectedChainId: number;
  cUsdcBalanceUsd?: number;
  erc20BalanceUsd?: number;
  operatorApproved: boolean;
  isIssuer: boolean;
}

export interface HcuMetric {
  id: string;
  label: string;
  scenario: string;
  used: number;
  limit: number;
  percentage: number;
  note: string;
}

export interface ProofFieldRow {
  field: string;
  solidityType: string;
  publicView: string;
  eip712View: string;
  auditorView: string;
  isPublic: boolean;
}

export interface ParityRow {
  attribute: string;
  testnet: string;
  mainnet: string;
  parityNote: string;
}
