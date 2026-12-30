<img src="docs/logo.svg" alt="ClearBook logo" width="48" height="48" />

# ClearBook

ClearBook is a private corporate lending platform on BNB Chain, built for the BNB Privacy Hackathon (Zama Track: Confidential Onchain Finance).

A borrower can raise a fixed-term loan without revealing how much money it wants or the highest interest rate it will pay. Lenders submit private dollar offers at public interest rates so competitors cannot copy or undercut those offers. The contract matches offers automatically on-chain, and anyone can verify whether a loan was repaid without seeing the dollar totals.

- **Live app:** [clearbook-bice.vercel.app](https://clearbook-bice.vercel.app) (routes `/`, `/desk`, `/borrow`, and `/proof`)
- **Demo video (2 min):** [Watch on YouTube](https://youtu.be/fCUT6QDhUpY)
- **Verified smart contract (Sourcify):** [`exact_match` on BSC Testnet](https://repo.sourcify.dev/97/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF) (match ID `64240603`)
- **Block explorer (BscScan Testnet):** [`0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF`](https://testnet.bscscan.com/address/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF)

## Screenshots

Watch the [2m 10s demo video on YouTube](https://youtu.be/fCUT6QDhUpY) or browse the four main routes below.

| Overview (`/`) | Lending Desk (`/desk`) |
| :---: | :---: |
| ![ClearBook Overview showing the 60-Second Judge Check and Lending Desk entry paths](docs/screenshots/overview.png) | ![ClearBook Lending Desk with loan list and encrypted cUSDC offer submission form](docs/screenshots/lend-desk.png) |
| Two entry paths: **60-Second Judge Check** (no wallet needed) and **Try the Lending Desk**. | Open and repaid corporate loans with encrypted `cUSDC` offer submission at public interest rates. |

| Borrow (`/borrow`) | Privacy Proof (`/proof?run=1`) |
| :---: | :---: |
| ![ClearBook Borrow workspace showing My loans and borrower settlement controls](docs/screenshots/borrow.png) | ![ClearBook 60-Second Live Verification showing 6 of 6 checks passed in 4.4s](docs/screenshots/privacy-proof.png) |
| Live corporate loans with borrower controls to close and match offers, cancel a loan, or share with an auditor. | **6 of 6 checks passed in 4.4s** against BSC Testnet, Zama Relayer, and Sourcify. |

## Two ways to try ClearBook

Open [clearbook-bice.vercel.app](https://clearbook-bice.vercel.app) and choose either path from the home page.

### 1. 60-Second Judge Check (no wallet needed)

1. Click **Run 60s live check** on the home page, or open [`/proof?run=1`](https://clearbook-bice.vercel.app/proof?run=1).
2. Wait as your browser runs 6 read-only checks directly against BSC Testnet, the Zama Testnet Relayer, and Sourcify. The checks confirm:
   - Smart contract and test token deployment on BSC Testnet
   - Encrypted loan target and maximum interest rate stored on-chain
   - In-browser encryption engine readiness
   - Live public repayment status (`Repaid: Yes`) for Loan #1
   - Confirmed settlement transaction receipts
   - Verified contract source code (`exact_match`)
3. Switch between **Public explorer**, **Your private view**, and **Auditor view** to compare what outsiders see against what authorized wallets see. Under **Auditor view** ([`/proof?view=auditor`](https://clearbook-bice.vercel.app/proof?view=auditor)), an authorized auditor wallet can connect on BSC Testnet, select any loan or lender offer, and click **Decrypt as auditor** (EIP-712 via Zama Relayer) to decrypt private figures directly in the browser. Unauthorized wallets are rejected by Zama ACL.

### 2. Full End-to-End Test on the Lending Desk (with your wallet)

1. Click **Open Lending Desk**, or open [`/desk`](https://clearbook-bice.vercel.app/desk). Connect MetaMask, Rabby, Trust Wallet, or another browser wallet on BSC Testnet with a small amount of `tBNB` for gas.
2. Click **Get test USDC** in the top bar, enter an amount such as `50000`, and click **Get test cUSDC**. The app mints free test USDC and converts it into private `cUSDC`.
3. Select **Atlas Logistics 90D Senior Facility** (Loan #0), pick an interest rate such as `7.5%`, enter an offer amount, and click **Submit private offer**.
4. Scroll to **My offers** and click **Reveal my numbers**. Sign the gasless wallet message to view your private dollar figures locally.
5. Click **Share with auditor** on any row to grant read-only access to an auditor wallet address. After you click **Share with auditor**, the auditor wallet can open [`/proof?view=auditor`](https://clearbook-bice.vercel.app/proof?view=auditor) and decrypt that specific loan or offer live in the browser.
6. Open **Borrow** ([`/borrow`](https://clearbook-bice.vercel.app/borrow)) in the top bar and select **Create new loan** if you want to open a loan, match offers, withdraw funds, and repay the loan end to end.

## How a loan works

1. **Borrower opens a loan.** The borrower sets a private target loan size, a private maximum interest rate, a public duration in days, and 5 public interest rate options.
2. **Lenders submit private offers.** Each lender chooses one of the 5 public interest rates, encrypts a dollar amount in the browser, and deposits private `cUSDC` into the contract.
3. **Contract matches offers on-chain.** In one transaction, the contract fills the lowest interest rates first, rejects any offer above the borrower's hidden maximum interest rate, and stops once the hidden target loan size is reached.
4. **Borrower repays and anyone verifies.** When the borrower repays principal plus interest, the contract checks exact payment privately and publishes a single public flag (`Repaid: Yes`) without revealing dollar amounts.

## Privacy boundary

Wallet addresses, transaction times, loan duration, and the 5 interest rate options are public on BNB Chain. All dollar amounts and the borrower's maximum interest rate remain encrypted on-chain.

| Information | Visibility | Who can see the real values |
| :--- | :--- | :--- |
| Borrower target loan size and maximum interest rate | Private | Borrower, and any auditor given access via **Share with auditor** |
| Lender offer, accepted, refund, and interest amounts | Private | Submitting lender, and any auditor given access via **Share with auditor** |
| Total borrowed and total interest owed | Private | Borrower, and any auditor given access via **Share with auditor** |
| 5 interest rate options and loan duration | Public | Everyone |
| Loan repaid status (`repaidFlag`) | Public 1-bit flag | Everyone after repayment |

## Technical verification

ClearBook runs multi-party matching on BNB Chain with Zama Fully Homomorphic Encryption (`@fhevm/solidity@0.14.9`) and `@openzeppelin/confidential-contracts@0.5.3` (ERC-7984). A zero-knowledge proof alone lets one party prove a statement about its own data, but it cannot sort and match hidden dollar offers from multiple independent lenders against a hidden borrower cap. With FHE, `ClearBook.sol` executes that allocation directly on encrypted integers in a single synchronous transaction.

```mermaid
flowchart LR
    Borrower["Borrower"] -->|"Open loan, match offers, withdraw, repay"| CB["ClearBook.sol on BSC Testnet (97)"]
    Lender["Lenders (up to 8 offers)"] -->|"Approve, submit offer, claim refund or payout"| CB
    CB <-->|"Private cUSDC transfers"| Token["cUSDCMock (ERC-7984)"]
    CB <-->|"Encrypted matching and repayment check"| Zama["Zama Coprocessor and Relayer"]
    Borrower -.->|"Share with auditor"| Auditor["Auditor"]
    Lender -.->|"Share with auditor"| Auditor
```

### Live BSC Testnet deployment (Chain ID `97`)

| Contract | Address | Notes |
| :--- | :--- | :--- |
| `ClearBook` | [`0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF`](https://testnet.bscscan.com/address/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF) | Deploy tx [`0x30dc880cec...`](https://testnet.bscscan.com/tx/0x30dc880cecc66af8a1a7bfd31eeda71e72bfd1f99bcac672fb8d61cb302e55ec), block `151292527`, Sourcify `exact_match` (`64240603`) |
| `cUSDCMock` (ERC-7984) | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Private 6-decimal ERC-7984 wrapper token (`ERC1967Proxy`) |
| `USDCMock` (ERC-20) | [`0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc`](https://testnet.bscscan.com/address/0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc) | Testnet ERC-20 with public `mint(address,uint256)` |

Deployer address: `0xc5709A4ac77Da3C3531DcdCfB6fD6C84DC93b5B6`.

Three live verification records are available on `/proof` and in the repository:

- **Loan #1 (Meridian Treasury 30D Settlement Proof):** Seeded CLI lifecycle of 12 transactions recorded in [`docs/PROOF.md`](docs/PROOF.md) and [`contracts/deployments/bscTestnet-e2e.json`](contracts/deployments/bscTestnet-e2e.json). Public repayment handle `repaidFlag` is `0x08667d4a40f1f1ae4294699f489619b8487560878dff00000000000000610000`, which decrypts to `true` via the Zama Testnet Relayer.
- **Loan #4 (Live browser E2E proof):** 12 transactions executed directly through the production web app on BSC Testnet, covering mint, approve, wrap, loan creation (`$5,000` target, `9.0%` max rate), two offers (`$8,000` at `7.5%` and `$2,000` at `10.5%`), matching, refund (`$3,000`), borrower withdrawal (`$5,000`), exact repayment (`5,030.821917`), payout claim, and auditor access grant. All 12 hashes are listed in [`web/src/lib/proofData.ts`](web/src/lib/proofData.ts).
- **Selective disclosure proof (Loan #0):** Live 2-wallet BSC Testnet check confirmed `grantFacilityAuditAccess` ([`0xa989409114e97a0818d4a059d95bd15446e6637ea1594f05565434017508feae`](https://testnet.bscscan.com/tx/0xa989409114e97a0818d4a059d95bd15446e6637ea1594f05565434017508feae), block `151447252`) allowed a separate auditor wallet (`0xF3ede64C30661ac8e401eE6AB9A90D71a3336281`) to decrypt Loan #0 in `/proof?view=auditor` while Loan #1 remained denied by Zama Relayer.

### Protocol limits and test results

The Hardhat fhEVM test suite passes **21 tests** (`npx hardhat test`, exit `0`). The measurements below come from that suite and the compiled contract artifact.

| Metric | Measured value | Protocol limit |
| :--- | ---: | ---: |
| Worst-case `clearBook` global HCU (8 offers across 5 rates) | `13,029,192` | `20,000,000` |
| Worst-case `clearBook` sequential HCU depth | `4,590,032` | `5,000,000` |
| `clearBook` global HCU (8 maxed `$10M` offers, 1 rate) | `7,729,064` | `20,000,000` |
| `ClearBook` runtime bytecode size | `12,627` bytes | `24,576` bytes |
| Max loan size | `$25,000,000` | Fits safely in `uint64` |
| Max single offer | `$10,000,000` | Fits safely in `uint64` |
| Max interest rate | `20.0%` (`2000` bps) | Fits safely in `uint64` |
| Max loan duration | `365` days | Fits safely in `uint64` |
| Max offers per loan | `8` offers | Fixed bound for synchronous HCU |

Moving from BSC Testnet (`97`) to BSC Mainnet (`56`) requires zero Solidity changes. `ClearBook.sol` accepts the mainnet ERC-7984 `cUSDT` token address at deployment, and the test faucet UI stays gated to Chain ID `97`.

## Limits and known gaps

- **No third-party security audit.** `ClearBook.sol` has passed 21 automated Hardhat fhEVM tests and live BSC Testnet end-to-end runs, but has not undergone an independent external smart contract security audit. Do not deposit mainnet funds before a formal audit.
- **No on-chain KYC or AML gating.** Participation is currently permissionless on BSC Testnet. Production institutional deployment requires wallet allowlisting or compliance credentials (for example, EAS or BABT attestations) before opening or funding loans.
- **8-offer cap per loan.** Each loan accepts at most 8 offers across 5 interest rate options so matching completes synchronously in one transaction within Zama's `5,000,000` sequential HCU depth ceiling (`4,590,032` measured, `91.8%`). Supporting larger lender syndicates requires multi-transaction batched matching.
- **Auditor access refresh and revocation.** `grantFacilityAuditAccess` and `grantTicketAuditAccess` call `FHE.allow` on the ciphertext handles stored at the time of the call. If you add an auditor before matching (`clearBook`) or repayment (`repayFacility`), call the grant function again after those transitions to expose the newly created handles. `FHE.allow` grants are not revocable on-chain in this testnet version. Revocation requires rotating handles or adding off-chain access-control middleware in a future version.
- **24-hour ERC-7984 operator approval.** Offers and repayments use a 24-hour `setOperator` approval on `cUSDCMock`. Migrating to hook-based `confidentialTransferAndCall` is planned for mainnet.
- **Per-tier versus per-ticket interest rounding.** `clearBook` floors accrued interest per interest rate tier, while `claimRepayment` floors per lender offer. Flooring keeps the contract solvent (never underpaid) and leaves at most `0.000007 cUSDC` (7 micro-USDC) of dust per loan.
- **Off-chain credit underwriting and default recourse.** ClearBook enforces private settlement and publishes a 1-bit `Repaid` flag on-chain, but borrower credit scoring, legal loan agreements, and off-chain collateral recovery remain outside the smart contract.
- **Public chain metadata.** Wallet addresses, timestamps, loan duration, and the 5 interest rate options are public on BNB Chain. Only dollar amounts and the borrower's maximum interest rate are encrypted.
- **Testnet only.** All live deployments use `USDCMock` and `cUSDCMock` on BSC Testnet (`97`). No mainnet deployment is live.

## Local development

Prerequisites are Node.js 22 or newer and npm.

```bash
# Smart contracts
cd contracts
npm install
npx hardhat compile
npx hardhat test

# Web app
cd ../web
npm install
npm run typecheck
npm run dev
```

## Repository layout

- `contracts/`: Hardhat project containing `ClearBook.sol`, 21 fhEVM tests, deployment scripts, and `deployments/bscTestnet-e2e.json`.
- `web/`: Next.js App Router frontend with routes `/` (Overview), `/desk` (Lend), `/borrow` (Borrow), and `/proof` (Privacy Proof and Auditor Inspection Panel).
- `docs/PROOF.md`: Live BSC Testnet deployment addresses, Loan #1 transaction hashes, and gas measurements.
- `docs/logo.svg`: ClearBook brand mark displayed at the top of this README.
- `docs/screenshots/`: App screenshots displayed in this README.

## License

MIT
