# ClearBook Onchain Verification & Proof (BSC Testnet 97)

## Deployed Contracts

| Contract | Address | Notes |
| :--- | :--- | :--- |
| `ClearBook` | `0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF` | Deploy tx `0x30dc880cecc66af8a1a7bfd31eeda71e72bfd1f99bcac672fb8d61cb302e55ec`, block `151292527` |
| `cUSDCMock` (ERC-7984) | `0xbD875FBC6048461f703691793049Da082CeF9e78` | ERC1967Proxy, impl `0xc2200ccdb8900a7678f0223528536332c2496795` (Sourcify `exact_match`), 6 decimals, rate `1` |
| `USDCMock` (underlying ERC-20) | `0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc` | 6 decimals, open `mint(address,uint256)` (`0x40c10f19`) verified live on BSC Testnet |

- **Deployer Address**: `0xc5709A4ac77Da3C3531DcdCfB6fD6C84DC93b5B6`
- **Sourcify Verification**: `exact_match` (`creationMatch` + `runtimeMatch`, matchId `64240603`, verified `2026-12-29T11:20:41Z`): https://repo.sourcify.dev/97/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF
- **BscScan Testnet**: https://testnet.bscscan.com/address/0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF

## Pre-Seeded Live Facilities

- **Facility #0 (`Open`, ready for live lender tickets)**: `Atlas Logistics 90D Senior Facility` (`[6.00%, 7.50%, 9.00%, 10.50%, 12.00%]` APR, 90-day tenor, encrypted `$250,000` target, encrypted `9.00%` max APR ceiling)
  - `createFacility`: `0xfcb68083295b3ef8dd2dc62bce880fa2100f7289419fa2e0568556edd2ab6e1c` (`932,785` gas)
- **Facility #1 (`Cleared` & repaid, full live E2E proof)**: `Meridian Treasury 30D Settlement Proof` (`[6.00%, 7.50%, 9.00%, 10.50%, 12.00%]` APR, 30-day tenor, encrypted `$50,000` target, `$60,000` bid at `7.50%` -> `$50,000` fill + `$10,000` refund -> exact repayment + coupon claim)

## Live BSC Testnet E2E Transaction Hashes (Facility #1)

| Step | Tx Hash | Gas Used |
| :--- | :--- | ---: |
| `USDCMock.mint` | `0x3cd84fd99d084902e3dbe4e6c0a3657352010d3a49cfb5157ec618570e0cfec5` | - |
| `USDCMock.approve` | `0x0b9e5a75c10814ab148d07f2b6d80b8428a359234da8396aa857e58f9d0c36e1` | - |
| `cUSDCMock.wrap` | `0xce5a1bc47593ed48a0e1ea601137d41dec67e00617ccd858e8616897bdfb8233` | - |
| `cUSDCMock.setOperator` | `0x31f9b16b056e61bb465e957a9668c9ac8f7221b14cffdfca5a0570060a045e94` | - |
| `createFacility` (#1) | `0xabbaf335936dc5a4e5ceba9f85f393314220241d7e351ea6e29e0aaaa0b4f72a` | `915,709` |
| `submitTicket` | `0x81db2d0a9fcc1f1b5092489548996a944bc727c46f37648fe58f7c19e14e28a7` | `1,245,340` |
| `clearBook` | `0x6eca1169cb453c1166008415885f39a77b7a35ce75f3c2611e94eb68808ff89e` | `782,109` |
| `drawProceeds` | `0xddcb2deb2bbff342a729821bf450baaf436e5be01c4d1c4e8bd315be26d6064b` | `401,177` |
| `claimRefund` | `0x113348df95c1404e637db5095af4370eb98f330693a2eb1ba2bd3c0f55dcd88b` | `402,140` |
| `repayFacility` | `0x3c9675246030d4638b829a94d01b21e2069da848b6e7a477c359771bb2c51f2b` | `1,069,671` |
| `claimRepayment` | `0x89ec6429f6ecf3c6abf4fb5b0b76b9b020d6ae1e1d7c9d224131730459e84839` | `597,195` |

- **1-Bit Public Solvency Proof (`repaidFlag` handle)**: `0x08667d4a40f1f1ae4294699f489619b8487560878dff00000000000000610000`
- **Live Zama Relayer `decryptPublicValues` result**: `true`

## Live Selective Disclosure Proof (2-Wallet Auditor E2E)

Verified on BSC Testnet (`97`) with a separate auditor wallet (`0xF3ede64C30661ac8e401eE6AB9A90D71a3336281`) using [`/proof?view=auditor`](https://clearbook-bice.vercel.app/proof?view=auditor):

- **Grant call:** `grantFacilityAuditAccess(0, 0xF3ede64C30661ac8e401eE6AB9A90D71a3336281)`
- **Tx hash:** [`0xa989409114e97a0818d4a059d95bd15446e6637ea1594f05565434017508feae`](https://testnet.bscscan.com/tx/0xa989409114e97a0818d4a059d95bd15446e6637ea1594f05565434017508feae) (block `151447252`)
- **Before grant:** The unauthorized auditor wallet was rejected by Zama ACL when attempting to decrypt Loan #0.
- **After grant:** The auditor wallet decrypted Loan #0 private figures directly in the browser via EIP-712 and the Zama Relayer.
- **Scope isolation:** Loan #1 remained denied by Zama Relayer ACL for the same auditor wallet.

## Local fhEVM HCU & Test Summary

- `npx hardhat test`: `21 passing` (`exit 0`) across the 4 Hardhat fhEVM test files
- `clearBook` (8 maxed tickets, 1 tier, `$25M` cap, `20%`, `365D`): `globalHCU = 7,729,064`, `maxHCUDepth = 4,590,032`
- `clearBook` (8 tickets across all 5 tiers): `globalHCU = 13,029,192`, `maxHCUDepth = 4,590,032`
- Limits: global `< 20,000,000`, sequential depth `< 5,000,000`
