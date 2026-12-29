import {
  CLEARBOOK_ADDRESS,
  CUSDC_ADDRESS,
  USDC_MOCK_ADDRESS,
} from "@/lib/contracts/addresses";
import type {
  HcuMetric,
  ParityRow,
  YieldTrancheBps,
} from "@/types/clearbook";

export const PUBLIC_YIELD_TRANCHES: readonly YieldTrancheBps[] = [
  600, 750, 900, 1050, 1200,
] as const;

export const TOKEN_DECIMALS = 6;
export const ZERO_HANDLE =
  "0x0000000000000000000000000000000000000000000000000000000000000000" as const;

export const PROTOCOL_LIMITS = {
  maxFacilityPrincipalUsd: 25_000_000,
  maxTicketUsd: 10_000_000,
  maxRateBps: 2000,
  maxTenorDays: 365,
  maxTicketsPerFacility: 8,
  runtimeBytecodeBytes: 12_627,
  eip170LimitBytes: 24_576,
  runtimeBytecodePercent: 51.4,
  testnetChainId: 97,
  mainnetChainId: 56,
  clearBookAddress: CLEARBOOK_ADDRESS,
  testnetTokenAddress: CUSDC_ADDRESS,
  underlyingTokenAddress: USDC_MOCK_ADDRESS,
  deployerAddress: "0xc5709A4ac77Da3C3531DcdCfB6fD6C84DC93b5B6",
  deployTxHash:
    "0x30dc880cecc66af8a1a7bfd31eeda71e72bfd1f99bcac672fb8d61cb302e55ec",
  deployBlock: 151292527,
  sourcifyUrl:
    "https://repo.sourcify.dev/97/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF",
  sourcifyMatchId: "64240603",
  facility1SettledId: 1,
  facility1RepaidFlagHandle:
    "0x08667d4a40f1f1ae4294699f489619b8487560878dff00000000000000610000",
} as const;

export interface LiveTxProofRow {
  step: string;
  txHash: string;
  gasUsed: string;
  blockNumber?: string;
}

/**
 * Complete 12-tx live browser-to-BSC-Testnet E2E proof executed through the production UI
 * on Facility #4 ("Live E2E 30D 0409": $5,000 target, 9.0% max APR, Ticket A $8,000 @ 7.5%,
 * Ticket B $2,000 @ 10.5% rejected, exact 5030.821917 repayment, and scoped audit grant).
 */
export const LIVE_BROWSER_E2E_PROOFS: readonly LiveTxProofRow[] = [
  {
    step: "USDCMock.mint (15,000 USDC)",
    txHash:
      "0xeec1731db6d218d00418b627120f22d057d15a021a4730fbf1cae3bb04e7d2c5",
    gasUsed: "52,587",
    blockNumber: "151,308,558",
  },
  {
    step: "USDCMock.approve (wrapper)",
    txHash:
      "0x1021cd9f1c5e7a9983722136755f757cadb4e79b16c8b6207a81478d8143e306",
    gasUsed: "46,904",
    blockNumber: "151,308,576",
  },
  {
    step: "cUSDCMock.wrap (15,000 cUSDC)",
    txHash:
      "0xe76b236f6133ab228eae4a2269d76df7796cfd4b5c494a7ac0e05af7acde84f4",
    gasUsed: "349,572",
    blockNumber: "151,308,580",
  },
  {
    step: "createFacility (#4: $5k target, 9.0% max APR)",
    txHash:
      "0xf8abf6135147892e7f88276f3fb3c81d4a824be9c0f57c264eef8c50b7891634",
    gasUsed: "870,632",
    blockNumber: "151,308,622",
  },
  {
    step: "submitTicket A ($8,000 @ 7.5% tranche)",
    txHash:
      "0x9637d15d5f28b9d6a4e2e2a4a6eb91cca19da0a48088f31a11ef9b511078b790",
    gasUsed: "1,219,935",
    blockNumber: "151,308,648",
  },
  {
    step: "submitTicket B ($2,000 @ 10.5% above ceiling)",
    txHash:
      "0x7aa5005d646cb838b5228a92137556af38c25e113b18695b6e77e9aa8acd6a40",
    gasUsed: "1,219,927",
    blockNumber: "151,308,674",
  },
  {
    step: "clearBook (1-tx sync FHE allocation)",
    txHash:
      "0xe2f661a4efc95fb4320ff69bfee9771f849460bd3053222114c176beea5f5840",
    gasUsed: "1,120,523",
    blockNumber: "151,308,687",
  },
  {
    step: "claimRefund (Ticket A: $3,000 excess)",
    txHash:
      "0x52746333c8c7b2e75891edbe5edf65f74aebeed8e42bb9fe43008394c14a5cdb",
    gasUsed: "402,140",
    blockNumber: "151,308,732",
  },
  {
    step: "drawProceeds ($5,000 raised principal)",
    txHash:
      "0x7ed89e48e68e5bd6a1bd7d8a4a589612d6108d998ff6b902fade6be5d52d79da",
    gasUsed: "401,177",
    blockNumber: "151,308,755",
  },
  {
    step: "repayFacility (5,030.821917 exact 6-dec)",
    txHash:
      "0x2e0f3038e77be656b53db4132f4b8ab7d550041e49273246f2cc1c713e14fe91",
    gasUsed: "1,069,695",
    blockNumber: "151,308,781",
  },
  {
    step: "claimRepayment (Ticket A: $5,000 + $30.82)",
    txHash:
      "0x9128fb3f033f1e1124534c8520c948f18cb91cbcbd5936b929ee3cbe932d4adc",
    gasUsed: "597,195",
    blockNumber: "151,309,152",
  },
  {
    step: "grantTicketAuditAccess (scoped FHE.allow)",
    txHash:
      "0xd67bba00fdf082eb4a0f05c71f2359d36d4deae164f274464959d33a4ea6fcf5",
    gasUsed: "358,691",
    blockNumber: "151,309,382",
  },
];

/**
 * Exact live BSC Testnet transaction hashes from contracts/deployments/bscTestnet-e2e.json
 * and gas measurements from docs/PROOF.md.
 */
export const LIVE_E2E_TX_PROOFS: readonly LiveTxProofRow[] = [
  {
    step: "createFacility (#0 Open seed)",
    txHash:
      "0xfcb68083295b3ef8dd2dc62bce880fa2100f7289419fa2e0568556edd2ab6e1c",
    gasUsed: "932,785",
  },
  {
    step: "USDCMock.mint",
    txHash:
      "0x3cd84fd99d084902e3dbe4e6c0a3657352010d3a49cfb5157ec618570e0cfec5",
    gasUsed: "-",
  },
  {
    step: "USDCMock.approve",
    txHash:
      "0x0b9e5a75c10814ab148d07f2b6d80b8428a359234da8396aa857e58f9d0c36e1",
    gasUsed: "-",
  },
  {
    step: "cUSDCMock.wrap",
    txHash:
      "0xce5a1bc47593ed48a0e1ea601137d41dec67e00617ccd858e8616897bdfb8233",
    gasUsed: "-",
  },
  {
    step: "cUSDCMock.setOperator",
    txHash:
      "0x31f9b16b056e61bb465e957a9668c9ac8f7221b14cffdfca5a0570060a045e94",
    gasUsed: "-",
  },
  {
    step: "createFacility (#1 Settlement proof)",
    txHash:
      "0xabbaf335936dc5a4e5ceba9f85f393314220241d7e351ea6e29e0aaaa0b4f72a",
    gasUsed: "915,709",
  },
  {
    step: "submitTicket",
    txHash:
      "0x81db2d0a9fcc1f1b5092489548996a944bc727c46f37648fe58f7c19e14e28a7",
    gasUsed: "1,245,340",
  },
  {
    step: "clearBook",
    txHash:
      "0x6eca1169cb453c1166008415885f39a77b7a35ce75f3c2611e94eb68808ff89e",
    gasUsed: "782,109",
  },
  {
    step: "drawProceeds",
    txHash:
      "0xddcb2deb2bbff342a729821bf450baaf436e5be01c4d1c4e8bd315be26d6064b",
    gasUsed: "401,177",
  },
  {
    step: "claimRefund",
    txHash:
      "0x113348df95c1404e637db5095af4370eb98f330693a2eb1ba2bd3c0f55dcd88b",
    gasUsed: "402,140",
  },
  {
    step: "repayFacility",
    txHash:
      "0x3c9675246030d4638b829a94d01b21e2069da848b6e7a477c359771bb2c51f2b",
    gasUsed: "1,069,671",
  },
  {
    step: "claimRepayment",
    txHash:
      "0x89ec6429f6ecf3c6abf4fb5b0b76b9b020d6ae1e1d7c9d224131730459e84839",
    gasUsed: "597,195",
  },
];

/**
 * Verified FHEVM HCU measurements from ClearBook.sol.
 */
export const VERIFIED_HCU_METRICS: readonly HcuMetric[] = [
  {
    id: "worst-global",
    label: "clearBook global HCU (worst-case)",
    scenario: "8 tickets x 5 yield tiers",
    used: 13_029_192,
    limit: 20_000_000,
    percentage: 65.1,
    note: "Single synchronous FHE clearing transaction with zero async KMS callback.",
  },
  {
    id: "worst-depth",
    label: "clearBook max HCU depth (worst-case)",
    scenario: "8 tickets x 5 yield tiers",
    used: 4_590_032,
    limit: 5_000_000,
    percentage: 91.8,
    note: "Sequential critical path stays within the 5,000,000 FHEVM depth ceiling.",
  },
  {
    id: "maxed-global",
    label: "clearBook global HCU (maxed tickets)",
    scenario: "8 maxed $10M tickets, 1 tier",
    used: 7_729_064,
    limit: 20_000_000,
    percentage: 38.6,
    note: "61.4% global headroom remaining when all 8 tickets submit maximum size.",
  },
  {
    id: "maxed-depth",
    label: "clearBook max HCU depth (maxed tickets)",
    scenario: "8 maxed $10M tickets, 1 tier",
    used: 4_590_032,
    limit: 5_000_000,
    percentage: 91.8,
    note: "Fixed depth invariant independent of dollar commitment magnitudes.",
  },
];

export const NETWORK_PARITY_ROWS: readonly ParityRow[] = [
  {
    attribute: "Chain ID",
    testnet: "97 (BSC Testnet)",
    mainnet: "56 (BSC Mainnet)",
    parityNote: "Environment config switch only",
  },
  {
    attribute: "Settlement token",
    testnet: `cUSDCMock (${CUSDC_ADDRESS.slice(0, 6)}...${CUSDC_ADDRESS.slice(-4)})`,
    mainnet: "cUSDT (ERC-7984)",
    parityNote: "Identical ERC-7984 interface",
  },
  {
    attribute: "ClearBook contract",
    testnet: "ClearBook.sol (12,627 bytes)",
    mainnet: "ClearBook.sol (12,627 bytes)",
    parityNote: "Zero code change required",
  },
  {
    attribute: "Faucet UI visibility",
    testnet: "Enabled in Shield & Faucet modal",
    mainnet: "Hidden automatically",
    parityNote: "Gated strictly on chainId === 97",
  },
  {
    attribute: "Sourcify verification",
    testnet: "exact_match (matchId 64240603)",
    mainnet: "exact_match on release",
    parityNote: "Deterministic bytecode check",
  },
];
