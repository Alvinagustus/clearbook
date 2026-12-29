# ClearBook

ClearBook is a confidential institutional credit and corporate bond bookbuilding desk on BNB Chain. Borrowers issue fixed-tenor facilities with encrypted target principal and maximum APR ceilings, and lenders submit sealed ERC-7984 commitments settled synchronously onchain in a single FHE transaction with Zama fhEVM.

- Live app URL: https://clearbook-bice.vercel.app
- Demo video: `[DEMO_VIDEO_URL_PLACEHOLDER]`
- Verified contract on Sourcify: [`exact_match` on Sourcify](https://repo.sourcify.dev/97/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF)
- Verified contract on BscScan Testnet: [`0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF`](https://testnet.bscscan.com/address/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF)

## How to use the live app

You can test the full encrypted bookbuilding flow on BSC Testnet (Chain ID `97`) at https://clearbook-bice.vercel.app:

1. **Connect wallet:** Click **Connect wallet** in the top right and select your browser wallet (MetaMask, Rabby, Trust Wallet, or any EIP-6963 wallet). Ensure you hold a small amount of `tBNB` for testnet gas. If your wallet is on another network, click **Switch to BSC Testnet 97** in the alert banner.
2. **Mint and shield `cUSDC`:** Click **Faucet & Shield** in the header, enter a test amount (for example `50000`), and click **Mint & Shield**. This runs `USDCMock.mint`, `USDCMock.approve`, and `cUSDCMock.wrap` to fund your encrypted ERC-7984 `cUSDC` balance.
3. **Submit a sealed lender ticket:** Select **CB-0000 (Atlas Logistics 90D Senior Facility)** on the left rail, pick a public yield tranche (for example `7.5%`), enter your commitment amount, and click **Submit sealed ticket**. The execution rail guides three real steps: ERC-7984 operator approval, local Zama FHEVM WASM encryption, and onchain submission.
4. **Decrypt locally and grant audit access:** Scroll to **My tickets & allocations** (masked as `•••••••• (FHE)` by default) and click **Decrypt allocations (EIP-712)** to sign a gasless permit and view your own figures locally. Click **Audit** on any ticket row to grant scoped read-only decryption to a compliance auditor via `grantTicketAuditAccess`.
5. **Run a full issuer lifecycle (optional):** Expand **Issuer controls** -> **Create facility** to originate your own facility with encrypted target principal and encrypted max APR ceiling. After at least one ticket is submitted, click **Clear book in FHE**, **Decrypt clearing totals (EIP-712)** (auto-fills exact 6-decimal repayment), **Draw down raised principal**, and **Repay principal + interest**.
6. **Verify cryptographic proofs (`/proof`):** Open the **Verification / Proof** tab to compare Public BscScan ciphertext handles against Local EIP-712 and Auditor views, inspect all 11 live Facility #1 transactions, and click **Verify live via Relayer** to confirm `repaidFlag = true` directly from Zama's testnet relayer.

## Why FHE is required instead of ZK alone

A zero-knowledge proof proves a statement about one party's private state, but it cannot compute an allocation across mutually hidden inputs from independent parties. In institutional bond bookbuilding, the borrower hides both target principal and maximum APR ceiling, and each lender hides their commitment size from competing lenders and from the borrower if rejected.

ClearBook solves this multi-party clearing problem directly onchain with Zama fhEVM (`@fhevm/solidity@0.14.9`) and ERC-7984 confidential tokens (`@openzeppelin/confidential-contracts@0.5.3`):

- `createFacility` stores the issuer target principal (`euint64`) and maximum APR ceiling (`euint16`) as ciphertexts.
- `submitTicket` uses direct ERC-7984 operator transfers (`setOperator` plus `confidentialTransferFrom`) and credits only the actual transferred `euint64` handle, so underfunded bids cannot distort clearing.
- `clearBook` runs synchronous price-time priority allocation across up to 8 sealed tickets and 5 public yield tranches in one transaction, rejecting tickets above the encrypted APR ceiling and capping total fills at the encrypted target principal.
- `repayFacility` checks exact principal plus interest homomorphically, refunds non-exact or duplicate transfers immediately, and exposes only a 1-bit `repaidFlag` boolean as publicly decryptable.
- `claimRepayment` computes each lender coupon in O(1) scalar arithmetic, decoupled from the clearing loop.

## Architecture

```mermaid
flowchart LR
    Issuer["Borrower (Issuer)"] -->|"createFacility, clearBook, drawProceeds, repayFacility"| CB["ClearBook.sol on BSC Testnet (97)"]
    Lender["Lenders (up to 8 tickets)"] -->|"setOperator, submitTicket, claimRefund, claimRepayment"| CB
    Lender -->|"confidentialTransferFrom"| Token["cUSDCMock (ERC-7984)"]
    Issuer -->|"confidentialTransferFrom"| Token
    CB <-->|"actual encrypted euint64 balances"| Token
    CB <-->|"TFHE ops, ACL, 1-bit public decrypt"| Zama["Zama Coprocessor and Relayer"]
    Issuer -.->|"grantFacilityAuditAccess"| Auditor["Compliance Auditor"]
    Lender -.->|"grantTicketAuditAccess"| Auditor
    Auditor -->|"EIP-712 user decryption"| Zama
```

### Component breakdown

- `contracts/contracts/ClearBook.sol`: Inherits `ZamaBscConfig` (`@fhevm/solidity@0.14.9`). Accepts an immutable `IERC7984 settlementToken` constructor argument. Stores `FacilityState` (`Open`, `Cleared`, `Cancelled`) plus `proceedsDrawn`, `hasRepaymentSubmission`, and encrypted `repaidFlag`.
- `cUSDCMock` (`ERC-7984`): Confidential 6-decimal token wrapper deployed behind an ERC-1967 proxy on BSC Testnet (`97`). Wraps `USDCMock` (`ERC-20`) at rate `1`.
- Zama Coprocessor and Relayer (`https://relayer.testnet.zama.org`): Executes homomorphic operations, enforces `FHE.allow` access control, and serves EIP-712 user decryption and 1-bit public decryption for `repaidFlag`.
- `web/`: Next.js App Router frontend built with TypeScript, Tailwind CSS, `wagmi`, `viem`, `@zama-fhe/sdk@3.10.0`, and `@zama-fhe/react-sdk@3.10.0`. Provides the `/` Bookbuilding Desk and `/proof` Verification and Audit explorer.

## Verified live deployment on BSC Testnet (`97`)

Deployer address: `0xc5709A4ac77Da3C3531DcdCfB6fD6C84DC93b5B6`.

| Contract | Address | Notes |
| :--- | :--- | :--- |
| `ClearBook` | [`0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF`](https://testnet.bscscan.com/address/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF) | Deploy tx [`0x30dc880cecc66af8a1a7bfd31eeda71e72bfd1f99bcac672fb8d61cb302e55ec`](https://testnet.bscscan.com/tx/0x30dc880cecc66af8a1a7bfd31eeda71e72bfd1f99bcac672fb8d61cb302e55ec), block `151292527` |
| `cUSDCMock` (ERC-7984) | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | ERC1967Proxy, implementation `0xc2200ccdb8900a7678f0223528536332c2496795` (Sourcify `exact_match`), 6 decimals, rate `1` |
| `USDCMock` (ERC-20) | [`0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc`](https://testnet.bscscan.com/address/0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc) | 6 decimals, open `mint(address,uint256)` (`0x40c10f19`) verified live on BSC Testnet |

Sourcify verification: `exact_match` (`creationMatch` and `runtimeMatch`, matchId `64240603`, verified `2026-12-29T11:20:41Z`) at [repo.sourcify.dev/97/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF](https://repo.sourcify.dev/97/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF).

### Pre-seeded live facilities

- **Facility #0 (`Open`, accepting lender tickets)**: `Atlas Logistics 90D Senior Facility`. Public yield tranches: `6.00%`, `7.50%`, `9.00%`, `10.50%`, `12.00%` APR. Tenor: 90 days. Encrypted `$250,000` target principal and encrypted `9.00%` max APR ceiling. Seeded in [`0xfcb68083295b3ef8dd2dc62bce880fa2100f7289419fa2e0568556edd2ab6e1c`](https://testnet.bscscan.com/tx/0xfcb68083295b3ef8dd2dc62bce880fa2100f7289419fa2e0568556edd2ab6e1c) (`932,785` gas).
- **Facility #1 (`Cleared` and repaid, complete E2E proof)**: `Meridian Treasury 30D Settlement Proof`. Public yield tranches: `6.00%`, `7.50%`, `9.00%`, `10.50%`, `12.00%` APR. Tenor: 30 days. Encrypted `$50,000` target principal, `$60,000` bid at `7.50%`, `$50,000` fill, `$10,000` refund, exact repayment, and coupon claim.

### Live BSC Testnet E2E transactions (Facility #1)

| Step | Transaction | Gas used |
| :--- | :--- | ---: |
| `USDCMock.mint` | [`0x3cd84fd99d...`](https://testnet.bscscan.com/tx/0x3cd84fd99d084902e3dbe4e6c0a3657352010d3a49cfb5157ec618570e0cfec5) | not recorded |
| `USDCMock.approve` | [`0x0b9e5a75c1...`](https://testnet.bscscan.com/tx/0x0b9e5a75c10814ab148d07f2b6d80b8428a359234da8396aa857e58f9d0c36e1) | not recorded |
| `cUSDCMock.wrap` | [`0xce5a1bc475...`](https://testnet.bscscan.com/tx/0xce5a1bc47593ed48a0e1ea601137d41dec67e00617ccd858e8616897bdfb8233) | not recorded |
| `cUSDCMock.setOperator` | [`0x31f9b16b05...`](https://testnet.bscscan.com/tx/0x31f9b16b056e61bb465e957a9668c9ac8f7221b14cffdfca5a0570060a045e94) | not recorded |
| `createFacility` (#1) | [`0xabbaf33593...`](https://testnet.bscscan.com/tx/0xabbaf335936dc5a4e5ceba9f85f393314220241d7e351ea6e29e0aaaa0b4f72a) | `915,709` |
| `submitTicket` | [`0x81db2d0a9f...`](https://testnet.bscscan.com/tx/0x81db2d0a9fcc1f1b5092489548996a944bc727c46f37648fe58f7c19e14e28a7) | `1,245,340` |
| `clearBook` | [`0x6eca1169cb...`](https://testnet.bscscan.com/tx/0x6eca1169cb453c1166008415885f39a77b7a35ce75f3c2611e94eb68808ff89e) | `782,109` |
| `drawProceeds` | [`0xddcb2deb2b...`](https://testnet.bscscan.com/tx/0xddcb2deb2bbff342a729821bf450baaf436e5be01c4d1c4e8bd315be26d6064b) | `401,177` |
| `claimRefund` | [`0x113348df95...`](https://testnet.bscscan.com/tx/0x113348df95c1404e637db5095af4370eb98f330693a2eb1ba2bd3c0f55dcd88b) | `402,140` |
| `repayFacility` | [`0x3c96752460...`](https://testnet.bscscan.com/tx/0x3c9675246030d4638b829a94d01b21e2069da848b6e7a477c359771bb2c51f2b) | `1,069,671` |
| `claimRepayment` | [`0x89ec6429f6...`](https://testnet.bscscan.com/tx/0x89ec6429f6ecf3c6abf4fb5b0b76b9b020d6ae1e1d7c9d224131730459e84839) | `597,195` |

1-bit public solvency proof (`repaidFlag` handle): `0x08667d4a40f1f1ae4294699f489619b8487560878dff00000000000000610000`. Live Zama Relayer `decryptPublicValues` result: `true`.

Full deployment manifest: [`contracts/deployments/bscTestnet-e2e.json`](contracts/deployments/bscTestnet-e2e.json). Summary ledger: [`docs/PROOF.md`](docs/PROOF.md).

## Privacy boundary and threat model

ClearBook does not claim total anonymity. Wallet addresses, transaction timestamps, and structural facility parameters are public on BNB Chain. Sensitive dollar amounts, rate ceilings, and allocations stay encrypted onchain.

| Data item | Visibility | Who can decrypt | Threat mitigated |
| :--- | :--- | :--- | :--- |
| Issuer `targetPrincipal` and `maxRateBps` | Encrypted (`euint64`, `euint16`) | Issuer, plus auditor via `grantFacilityAuditAccess` | Stops lenders from gaming the issuer reserve ceiling or exact funding need. |
| Lender ticket `committed`, `filled`, `refunded` | Encrypted (`euint64`) | Submitting lender only, plus auditor via `grantTicketAuditAccess` | Stops competing lenders and the issuer from inspecting rejected or oversized bids. |
| Facility `tierAllocated[5]`, `totalRaised`, `totalInterestOwed`, `totalRepaymentOwed` | Encrypted (`euint64`) | Issuer, plus auditor via `grantFacilityAuditAccess` | Keeps total debt load and final pricing confidential from public observers. |
| Per-lender coupon and `repaymentClaimed` | Encrypted (`euint64`, `ebool`) | Submitting lender only | Keeps individual cash flows private at settlement. |
| Five public yield tranches (`tierRatesBps[5]`), tenor, close time, grace period, state, ticket count | Public plaintext | Anyone | Allows price discovery and deterministic synchronous clearing without leaking amounts. |
| `repaidFlag` solvency attestation | 1-bit public decryptable (`ebool`) | Anyone after repayment submission | Confirms timely repayment onchain without disclosing principal or interest totals. |
| Wallet addresses and tx metadata | Public chain data | Anyone | Standard EVM transparency. Users requiring address unlinkability need external wallet hygiene. |

## Verified FHEVM HCU telemetry and `euint64` overflow proof

All measurements come from the local Hardhat fhEVM mock suite (`npx hardhat test`, `10 passing (5s)`, exit `0`):

| Metric | Measured | Protocol limit | Headroom |
| :--- | ---: | ---: | ---: |
| `clearBook` worst-case global HCU (8 tickets across all 5 tiers) | `13,029,192` | `20,000,000` | `6,970,808` |
| `clearBook` global HCU (8 maxed tickets in 1 tier, `$25M` cap, `20%`, `365d`) | `7,729,064` | `20,000,000` | `12,270,936` |
| `clearBook` max sequential HCU depth (both scenarios) | `4,590,032` | `5,000,000` | `409,968` |
| `ClearBook` runtime bytecode size | `12,627` bytes | `24,576` bytes | `11,949` bytes |

### `euint64` overflow-safety bounds

`ClearBook.sol` enforces hard compile-time ceilings on 6-decimal token units (`1e6`):

- `MAX_FACILITY_PRINCIPAL = 25_000_000 * 1e6` (`$25,000,000`)
- `MAX_TICKET = 10_000_000 * 1e6` (`$10,000,000`)
- `MAX_RATE_BPS = 2000` (`20.00%` APR)
- `MAX_TENOR_DAYS = 365`
- `MAX_TICKETS = 8`

Every worst-case intermediate product fits inside `uint64` (`type(uint64).max = 1.844e19`):

- Tier aggregate coupon numerator: `25_000_000 * 1e6 * 2000 * 365 = 1.825e19 < 1.844e19`.
- Single-ticket coupon numerator: `10_000_000 * 1e6 * 2000 * 365 = 7.3e18 < 1.844e19`.

## Mainnet day-1 readiness

`ClearBook.sol` inherits `ZamaBscConfig` from `@fhevm/solidity@0.14.9` and takes `IERC7984 settlementToken` as an immutable constructor parameter. Moving from BSC Testnet (`97`) to BSC Mainnet (`56`) requires zero Solidity source changes:

| Setting | BSC Testnet (`97`) | BSC Mainnet (`56`) |
| :--- | :--- | :--- |
| Contract code | `ClearBook.sol` (`ZamaBscConfig`) | Identical `ClearBook.sol` (`ZamaBscConfig`) |
| Settlement token (`IERC7984`) | `cUSDCMock` (`0xbD875FBC6048461f703691793049Da082CeF9e78`) | Canonical `cUSDT` ERC-7984 token address |
| Testnet faucet UI | Shown on `chainId === 97` | Hidden automatically on `chainId === 56` |

## Local setup and commands

### Prerequisites

- Node.js 22 or newer
- npm
- A BSC Testnet wallet funded with tBNB for live deployment or write transactions

### Run smart contract compile and tests

```bash
cd contracts
npm install
npx hardhat compile
npx hardhat test
```

Expected test result: `10 passing (5s)` with exit code `0`.

### Optional BSC Testnet deployment and seeding

Create `contracts/.env` with your deployment variables before running network scripts. Do not commit private keys.

- `PRIVATE_KEY`: deployer wallet private key for BSC Testnet (`97`)
- `BSC_TESTNET_RPC_URL`: RPC endpoint for BSC Testnet (optional if configured in Hardhat)

```bash
cd contracts
npm run deploy:bsc-testnet
npm run seed:bsc-testnet
```

### Run the web application locally

```bash
cd web
npm install
npm run typecheck
npm run dev
```

For production builds, run `npm run build` followed by `npm run start` inside `web/`.

## Repository layout

- `contracts/`: Hardhat project with `ClearBook.sol`, mock ERC-7984 token contracts, tests, scripts, and `deployments/bscTestnet-e2e.json`.
- `web/`: Next.js App Router frontend (`/` Bookbuilding Desk and `/proof` Verification and Audit).
- `docs/`: Verification proof (`PROOF.md`) and hackathon submission copy (`SUBMISSION.md`).
- `specs/`: Feature specification (`spec.md`), plan, and task definitions.
- `DESIGN.md`: Visual tokens, contrast ratios, typography, layout, and accessibility rules.

## Limits and known gaps

- **Ticket cap**: Each facility accepts up to `MAX_TICKETS = 8` sealed tickets so `clearBook` stays inside Zama's `5,000,000` sequential HCU depth limit (`4,590,032` measured).
- **Single-currency settlement**: Each `ClearBook` deployment settles in one immutable `IERC7984` token (`cUSDCMock` on Testnet, canonical `cUSDT` on Mainnet).
- **Fixed coupon rounding dust**: Integer floor division per lender vs. per tier leaves at most `ticketCount - 1` wei (`0.000007` in 6-decimal units) of rounding dust in escrow, ensuring the contract remains strictly solvent for every lender claim.
- **Public address graph**: Wallet addresses, gas usage, and transaction timestamps remain visible on BNB Chain.
- **What is not yet live**: Multi-facility historical charts, CSV audit exports, and independent external smart contract security audits beyond automated tests and local Hardhat fhEVM verification are not included.

## License

MIT
