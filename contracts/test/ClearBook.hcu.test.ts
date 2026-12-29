import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import type { ClearBook, MockERC7984 } from "../typechain-types";

const USDC = (amount: number) => BigInt(amount) * 1_000_000n;
const MAX_TICKET = USDC(10_000_000);
const MAX_TIERS: [number, number, number, number, number] = [1200, 1400, 1600, 1800, 2000];

describe("ClearBook - HCU Budget & uint64 Overflow Stress", function () {
  it("clears 8 maxed $10M tickets in 1 tx within HCU limits and zero overflow", async function () {
    const signers = await ethers.getSigners();
    const issuer = signers[0];
    const lenders = signers.slice(1, 9);

    const tokenFactory = await ethers.getContractFactory("MockERC7984");
    const token = (await tokenFactory.deploy("Confidential USDC", "cUSDC")) as unknown as MockERC7984;
    await token.waitForDeployment();
    const tokenAddr = await token.getAddress();

    const bookFactory = await ethers.getContractFactory("ClearBook");
    const book = (await bookFactory.deploy(tokenAddr)) as unknown as ClearBook;
    await book.waitForDeployment();
    const bookAddr = await book.getAddress();

    const until = (await time.latest()) + 86400 * 30;
    for (const lender of lenders) {
      await token.mint(lender.address, MAX_TICKET);
      await token.connect(lender).setOperator(bookAddr, until);
    }

    // Put ALL 8 maxed $10M tickets ($80M demand) into the HIGHEST tier (20.00% APR, 365 days).
    // targetPrincipal is capped at MAX_FACILITY_PRINCIPAL ($25M), so tierAlloc[4] * 730_000 = 1.825e19 < uint64.max.
    // Exact coupon math must produce exactly $5,000,000 interest on $25,000,000 raised.
    const closeTime = (await time.latest()) + 3600;
    const encFac = await fhevm
      .createEncryptedInput(bookAddr, issuer.address)
      .add64(USDC(80_000_000))
      .add16(2000)
      .encrypt();

    await book
      .connect(issuer)
      .createFacility("Max Stress $25M Cap 20% 365D", MAX_TIERS, 365, closeTime, 3600, encFac.handles[0], encFac.handles[1], encFac.inputProof);

    for (let i = 0; i < 8; i++) {
      const enc = await fhevm.createEncryptedInput(bookAddr, lenders[i].address).add64(MAX_TICKET).encrypt();
      await book.connect(lenders[i]).submitTicket(0, 4, enc.handles[0], enc.inputProof);
    }

    const tx = await book.connect(issuer).clearBook(0);
    const receipt = await tx.wait();
    expect(receipt).to.not.equal(null);

    const hcuInfo = fhevm.computeTransactionHCU(receipt!);
    console.log(
      `clearBook (8 maxed tickets, 1 tier): globalHCU=${hcuInfo.globalHCU}, maxHCUDepth=${hcuInfo.maxHCUDepth}`
    );
    expect(hcuInfo.globalHCU).to.be.lessThan(20_000_000);
    expect(hcuInfo.maxHCUDepth).to.be.lessThan(5_000_000);

    const fh = await book.getFacilityHandles(0);
    const totalRaised = await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalRaised, bookAddr, issuer);
    const totalInterest = await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalInterestOwed, bookAddr, issuer);
    const totalRepayment = await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalRepaymentOwed, bookAddr, issuer);

    expect(totalRaised).to.equal(USDC(25_000_000));
    expect(totalInterest).to.equal(USDC(5_000_000));
    expect(totalRepayment).to.equal(USDC(30_000_000));
  });

  it("clears 8 tickets spread across ALL 5 tiers within HCU limits", async function () {
    const signers = await ethers.getSigners();
    const issuer = signers[0];
    const lenders = signers.slice(1, 9);

    const tokenFactory = await ethers.getContractFactory("MockERC7984");
    const token = (await tokenFactory.deploy("Confidential USDC", "cUSDC")) as unknown as MockERC7984;
    await token.waitForDeployment();
    const tokenAddr = await token.getAddress();

    const bookFactory = await ethers.getContractFactory("ClearBook");
    const book = (await bookFactory.deploy(tokenAddr)) as unknown as ClearBook;
    await book.waitForDeployment();
    const bookAddr = await book.getAddress();

    const until = (await time.latest()) + 86400 * 30;
    for (const lender of lenders) {
      await token.mint(lender.address, MAX_TICKET);
      await token.connect(lender).setOperator(bookAddr, until);
    }

    const closeTime = (await time.latest()) + 3600;
    const encFac = await fhevm
      .createEncryptedInput(bookAddr, issuer.address)
      .add64(USDC(50_000_000))
      .add16(2000)
      .encrypt();

    await book
      .connect(issuer)
      .createFacility("5-Tier HCU Worst Case", MAX_TIERS, 365, closeTime, 3600, encFac.handles[0], encFac.handles[1], encFac.inputProof);

    // Spread 8 tickets across all 5 tiers: [0, 1, 2, 3, 4, 0, 1, 2]
    for (let i = 0; i < 8; i++) {
      const enc = await fhevm.createEncryptedInput(bookAddr, lenders[i].address).add64(MAX_TICKET).encrypt();
      await book.connect(lenders[i]).submitTicket(0, i % 5, enc.handles[0], enc.inputProof);
    }

    const tx = await book.connect(issuer).clearBook(0);
    const receipt = await tx.wait();
    const hcuInfo = fhevm.computeTransactionHCU(receipt!);
    console.log(
      `clearBook (8 tickets x 5 tiers): globalHCU=${hcuInfo.globalHCU}, maxHCUDepth=${hcuInfo.maxHCUDepth}`
    );
    expect(hcuInfo.globalHCU).to.be.lessThan(20_000_000);
    expect(hcuInfo.maxHCUDepth).to.be.lessThan(5_000_000);

    // First 2.5 tickets fill in tier order: t=0 has tickets 0 ($10M) and 5 ($10M), t=1 gets $5M from ticket 1.
    const fh = await book.getFacilityHandles(0);
    const totalRaised = await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalRaised, bookAddr, issuer);
    const totalInterest = await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalInterestOwed, bookAddr, issuer);
    const totalRepayment = await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalRepaymentOwed, bookAddr, issuer);
    expect(totalRaised).to.equal(USDC(25_000_000));
    expect(totalInterest).to.equal(USDC(2_400_000) + USDC(700_000)); // 12% of $20M + 14% of $5M
    expect(totalRepayment).to.equal(USDC(28_100_000));
  });
});
