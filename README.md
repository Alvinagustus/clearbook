# ClearBook

ClearBook is a private corporate lending platform on BNB Chain.

Companies raise fixed-term loans without revealing how much they want to borrow or the highest interest rate they are willing to pay. Lenders submit private dollar offers at public interest rates so competitors cannot copy or undercut their bids. Everything is matched automatically on-chain using Zama Fully Homomorphic Encryption (FHE), and anyone can verify whether a loan was repaid without seeing the dollar amounts.

- **Live app:** https://clearbook-bice.vercel.app
- **Demo video:** `[DEMO_VIDEO_URL_PLACEHOLDER]`
- **Verified smart contract (Sourcify):** [`exact_match` on Chain 97](https://repo.sourcify.dev/97/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF)
- **Explorer (BscScan Testnet):** [`0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF`](https://testnet.bscscan.com/address/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF)

## Two ways to try ClearBook

Open https://clearbook-bice.vercel.app and choose your path right from the home page:

### 1. 60-Second Judge Check (no wallet needed)

1. Click **Run 60s live check** (or open `/proof`).
2. Your browser runs 6 live read-only checks directly against BSC Testnet, the Zama Testnet Relayer, and Sourcify:
   - Live smart contract and test token deployment
   - Encrypted loan targets and rate caps on-chain
   - In-browser encryption engine readiness
   - Live public repayment verification (`Repaid: Yes`)
   - Confirmed settlement transaction history
   - Verified contract source code (`exact_match`)
3. Switch between **Public explorer**, **Your private view**, and **Auditor view** to compare what outsiders see versus authorized parties.

### 2. Full End-to-End Test (with your own wallet)

1. Click **Open Lending Desk** (or open `/desk`) and connect MetaMask, Rabby, Trust Wallet, or any browser wallet on **BSC Testnet** (with a small amount of `tBNB` for gas).
2. Click **Get test USDC** in the top bar, enter an amount (for example `50000`), and click **Get test cUSDC**. This mints free test USDC and converts it into private `cUSDC`.
3. Select **Atlas Logistics 90D Senior Facility**, pick an interest rate (for example `7.5%`), enter your offer amount, and click **Submit private offer**.
4. Scroll to **My offers** and click **Reveal my numbers** to sign a gasless wallet message and view your private figures locally. Click **Share with auditor** on any row to grant read-only access to an auditor wallet.
5. Expand **Borrower controls** -> **Create new loan** if you want to open your own loan, match offers, withdraw funds, and repay the full lifecycle end to end.

## How it works

1. **Borrower opens a loan:** Sets a private target loan size, a private maximum interest rate, a loan duration (for example 90 days), and 5 public interest rate options.
2. **Lenders submit private offers:** Each lender picks one of the 5 interest rates, encrypts their dollar amount in the browser, and deposits private `cUSDC` into the contract.
3. **Matched privately on-chain:** In one transaction, the contract fills the lowest interest rates first, rejects offers above the borrower's hidden rate cap, and stops once the hidden target loan size is reached.
4. **Repayment and public check:** When the borrower repays principal plus interest, the contract checks exact payment privately and publishes a single public `Repaid: Yes` flag without revealing dollar totals.

## Why FHE instead of ZK alone

A zero-knowledge proof lets one party prove a fact about their own private data, but it cannot sort and match hidden numbers submitted by multiple independent parties. In corporate lending, the borrower hides their target size and rate cap while each lender hides their dollar offer from other lenders.

ClearBook runs this multi-party matching directly on BNB Chain with `@fhevm/solidity@0.14.9` and `@openzeppelin/confidential-contracts@0.5.3` (ERC-7984):

```mermaid
flowchart LR
    Borrower["Borrower"] -->|"Open loan, match offers, withdraw, repay"| CB["ClearBook.sol on BSC Testnet (97)"]
    Lender["Lenders (up to 8 offers)"] -->|"Approve, submit offer, claim refund/payout"| CB
    CB <-->|"Private cUSDC transfers"| Token["cUSDCMock (ERC-7984)"]
    CB <-->|"Encrypted matching & repayment check"| Zama["Zama Coprocessor & Relayer"]
    Borrower -.->|"Share read-only access"| Auditor["Auditor"]
    Lender -.->|"Share read-only access"| Auditor
```

## Privacy boundary

Wallet addresses, transaction times, loan duration, and the 5 interest rate options are public on BNB Chain. All dollar amounts and the borrower's rate cap remain encrypted on-chain:

| Information | Visibility | Who can see real values |
| :--- | :--- | :--- |
| Borrower target loan size & max rate | Private (`euint64`, `euint16`) | Borrower, plus shared auditor |
| Lender offer, accepted, refund, and interest amounts | Private (`euint64`) | Submitting lender, plus shared auditor |
| Total borrowed & total interest owed | Private (`euint64`) | Borrower, plus shared auditor |
| 5 interest rate options & loan duration | Public | Everyone |
| Loan repaid status (`repaidFlag`) | Public 1-bit flag (`ebool`) | Everyone after repayment |

## Live BSC Testnet deployment (Chain ID `97`)

| Contract | Address | Notes |
| :--- | :--- | :--- |
| `ClearBook` | [`0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF`](https://testnet.bscscan.com/address/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF) | Deploy tx [`0x30dc880cec...`](https://testnet.bscscan.com/tx/0x30dc880cecc66af8a1a7bfd31eeda71e72bfd1f99bcac672fb8d61cb302e55ec), Sourcify `exact_match` (`64240603`) |
| `cUSDCMock` (ERC-7984) | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Private 6-decimal wrapper token |
| `USDCMock` (ERC-20) | [`0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc`](https://testnet.bscscan.com/address/0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc) | Testnet ERC-20 with public `mint` |

Full on-chain transaction records (both the seeded Facility #1 lifecycle and the live browser E2E Facility #4 lifecycle) are listed in [`docs/PROOF.md`](docs/PROOF.md) and [`contracts/deployments/bscTestnet-e2e.json`](contracts/deployments/bscTestnet-e2e.json).

## Verified technical limits

All figures come from the Hardhat fhEVM test suite (`npx hardhat test`, **21 passing**, exit `0`):

| Metric | Measured | Protocol ceiling |
| :--- | ---: | ---: |
| Worst-case `clearBook` global HCU (8 offers across 5 rates) | `13,029,192` | `20,000,000` |
| Worst-case `clearBook` sequential HCU depth | `4,590,032` | `5,000,000` |
| `ClearBook` runtime bytecode size | `12,627` bytes | `24,576` bytes |
| Max loan size / max single offer / max rate / max duration | `$25M` / `$10M` / `20%` / `365d` | Guaranteed safe inside `uint64` |

Moving from BSC Testnet (`97`) to BSC Mainnet (`56`) requires zero Solidity changes: `ClearBook.sol` inherits `ZamaBscConfig` and accepts the canonical `cUSDT` ERC-7984 token address at deployment.

## Local development

Prerequisites: Node.js 22+ and npm.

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

- `contracts/`: Hardhat project with `ClearBook.sol`, test suites (`21` tests), deployment scripts, and `deployments/bscTestnet-e2e.json`.
- `web/`: Next.js App Router frontend (`/` Overview, `/desk` Lending Desk, `/proof` Privacy Proof).
- `docs/PROOF.md`: Live BSC Testnet transaction receipts and verification proof.

## License

MIT
