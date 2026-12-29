import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import type { ClearBook, MockERC7984 } from "../typechain-types";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

const USDC = (amount: number) => BigInt(amount) * 1_000_000n;
const COUPON_DENOM = 3_650_000n;
const TIER_RATES: [number, number, number, number, number] = [600, 750, 900, 1050, 1200];

describe("ClearBook - Core Lifecycle", function () {
  let token: MockERC7984;
  let book: ClearBook;
  let issuer: HardhatEthersSigner;
  let lenders: HardhatEthersSigner[];
  let tokenAddr: string;
  let bookAddr: string;

  async function encryptFacilityParams(
    targetPrincipal: bigint,
    maxRateBps: number,
    signer: HardhatEthersSigner
  ) {
    return fhevm
      .createEncryptedInput(bookAddr, signer.address)
      .add64(targetPrincipal)
      .add16(maxRateBps)
      .encrypt();
  }

  async function encryptAmount(amount: bigint, signer: HardhatEthersSigner) {
    return fhevm
      .createEncryptedInput(bookAddr, signer.address)
      .add64(amount)
      .encrypt();
  }

  beforeEach(async function () {
    const signers = await ethers.getSigners();
    issuer = signers[0];
    lenders = signers.slice(1, 9); // 8 lenders

    const tokenFactory = await ethers.getContractFactory("MockERC7984");
    token = (await tokenFactory.deploy("Confidential USDC", "cUSDC")) as unknown as MockERC7984;
    await token.waitForDeployment();
    tokenAddr = await token.getAddress();

    const bookFactory = await ethers.getContractFactory("ClearBook");
    book = (await bookFactory.deploy(tokenAddr)) as unknown as ClearBook;
    await book.waitForDeployment();
    bookAddr = await book.getAddress();

    const until = (await time.latest()) + 86400 * 30;
    for (const lender of lenders) {
      await token.mint(lender.address, USDC(200_000));
      await token.connect(lender).setOperator(bookAddr, until);
    }
    await token.mint(issuer.address, USDC(200_000));
    await token.connect(issuer).setOperator(bookAddr, until);
  });

  it("executes full 8-ticket price-time priority lifecycle with exact coupons", async function () {
    const tenorDays = 90;
    const targetPrincipal = USDC(100_000);
    const maxRateBps = 900; // rejects tiers 3 (10.5%) and 4 (12.0%)
    const closeTime = (await time.latest()) + 3600;
    const gracePeriod = 3600;

    const encFac = await encryptFacilityParams(targetPrincipal, maxRateBps, issuer);
    await expect(
      book
        .connect(issuer)
        .createFacility(
          "Helios Corp 90D Senior Facility",
          TIER_RATES,
          tenorDays,
          closeTime,
          gracePeriod,
          encFac.handles[0],
          encFac.handles[1],
          encFac.inputProof
        )
    )
      .to.emit(book, "FacilityCreated")
      .withArgs(0, issuer.address, "Helios Corp 90D Senior Facility", TIER_RATES, tenorDays, closeTime, gracePeriod);

    // Deliberately submit tickets out of yield order to verify price-time priority sorting:
    // t=0 (6.0%): lender[1] $20k, lender[4] $15k -> both full fill ($35k)
    // t=1 (7.5%): lender[2] $30k -> full fill ($30k, cum $65k)
    // t=2 (9.0%): lender[0] $25k -> full fill ($25k, cum $90k), lender[5] $20k -> partial $10k (cum $100k), lender[7] $10k -> $0 fill
    // t=3 (10.5%): lender[3] $25k -> rejected ($0 fill)
    // t=4 (12.0%): lender[6] $15k -> rejected ($0 fill)
    const bids = [
      { lenderIdx: 3, tier: 3, amount: USDC(25_000), expectedFill: 0n },
      { lenderIdx: 1, tier: 0, amount: USDC(20_000), expectedFill: USDC(20_000) },
      { lenderIdx: 0, tier: 2, amount: USDC(25_000), expectedFill: USDC(25_000) },
      { lenderIdx: 6, tier: 4, amount: USDC(15_000), expectedFill: 0n },
      { lenderIdx: 2, tier: 1, amount: USDC(30_000), expectedFill: USDC(30_000) },
      { lenderIdx: 4, tier: 0, amount: USDC(15_000), expectedFill: USDC(15_000) },
      { lenderIdx: 5, tier: 2, amount: USDC(20_000), expectedFill: USDC(10_000) },
      { lenderIdx: 7, tier: 2, amount: USDC(10_000), expectedFill: 0n },
    ];

    for (let i = 0; i < bids.length; i++) {
      const b = bids[i];
      const enc = await encryptAmount(b.amount, lenders[b.lenderIdx]);
      await expect(book.connect(lenders[b.lenderIdx]).submitTicket(0, b.tier, enc.handles[0], enc.inputProof))
        .to.emit(book, "TicketSubmitted")
        .withArgs(0, i, lenders[b.lenderIdx].address, b.tier);
    }

    await expect(book.connect(issuer).clearBook(0)).to.emit(book, "BookCleared").withArgs(0, 8);

    const facView = await book.getFacility(0);
    expect(facView.state).to.equal(1); // Cleared
    expect(facView.ticketCount).to.equal(8);

    // Expected per-tier allocations & interest
    const expectedTierAlloc = [USDC(35_000), USDC(30_000), USDC(35_000), 0n, 0n];
    let expectedInterest = 0n;
    for (let t = 0; t < 5; t++) {
      expectedInterest += (expectedTierAlloc[t] * BigInt(TIER_RATES[t]) * BigInt(tenorDays)) / COUPON_DENOM;
    }
    const expectedRepayment = targetPrincipal + expectedInterest;

    const fh = await book.getFacilityHandles(0);
    const totalRaised = await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalRaised, bookAddr, issuer);
    const totalInterest = await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalInterestOwed, bookAddr, issuer);
    const totalRepayment = await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalRepaymentOwed, bookAddr, issuer);

    expect(totalRaised).to.equal(targetPrincipal);
    expect(totalInterest).to.equal(expectedInterest);
    expect(totalRepayment).to.equal(expectedRepayment);

    for (let t = 0; t < 5; t++) {
      const alloc = await fhevm.userDecryptEuint(FhevmType.euint64, fh.tierAllocated[t], bookAddr, issuer);
      expect(alloc).to.equal(expectedTierAlloc[t]);
    }

    // Check individual ticket decrypted fill/refund
    for (let i = 0; i < bids.length; i++) {
      const b = bids[i];
      const th = await book.getTicketHandles(0, i);
      const fill = await fhevm.userDecryptEuint(FhevmType.euint64, th.filled, bookAddr, lenders[b.lenderIdx]);
      const refund = await fhevm.userDecryptEuint(FhevmType.euint64, th.refunded, bookAddr, lenders[b.lenderIdx]);
      expect(fill).to.equal(b.expectedFill);
      expect(refund).to.equal(b.amount - b.expectedFill);
    }

    // Issuer draws proceeds once
    const issuerBalBeforeDraw = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      await token.confidentialBalanceOf(issuer.address),
      tokenAddr,
      issuer
    );
    await expect(book.connect(issuer).drawProceeds(0)).to.emit(book, "ProceedsDrawn").withArgs(0, issuer.address);
    const issuerBalAfterDraw = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      await token.confidentialBalanceOf(issuer.address),
      tokenAddr,
      issuer
    );
    expect(issuerBalAfterDraw - issuerBalBeforeDraw).to.equal(targetPrincipal);
    await expect(book.connect(issuer).drawProceeds(0)).to.be.revertedWithCustomError(book, "AlreadyClaimed");

    // Lenders claim refunds once
    for (let i = 0; i < bids.length; i++) {
      const b = bids[i];
      const lender = lenders[b.lenderIdx];
      const before = await fhevm.userDecryptEuint(
        FhevmType.euint64,
        await token.confidentialBalanceOf(lender.address),
        tokenAddr,
        lender
      );
      await book.connect(lender).claimRefund(0, i);
      const after = await fhevm.userDecryptEuint(
        FhevmType.euint64,
        await token.confidentialBalanceOf(lender.address),
        tokenAddr,
        lender
      );
      expect(after - before).to.equal(b.amount - b.expectedFill);
      await expect(book.connect(lender).claimRefund(0, i)).to.be.revertedWithCustomError(book, "AlreadyClaimed");
    }

    // Issuer repays exact totalRepaymentOwed
    const encRepay = await encryptAmount(totalRepayment, issuer);
    await expect(book.connect(issuer).repayFacility(0, encRepay.handles[0], encRepay.inputProof))
      .to.emit(book, "RepaymentSubmitted")
      .withArgs(0, issuer.address);

    const fhAfterRepay = await book.getFacilityHandles(0);
    const isRepaidPublic = await fhevm.publicDecryptEbool(fhAfterRepay.repaidFlag);
    expect(isRepaidPublic).to.equal(true);

    // Lenders claim principal + O(1) coupon; duplicate claim transfers 0
    for (let i = 0; i < bids.length; i++) {
      const b = bids[i];
      const lender = lenders[b.lenderIdx];
      const expectedCoupon = (b.expectedFill * BigInt(TIER_RATES[b.tier]) * BigInt(tenorDays)) / COUPON_DENOM;
      const expectedPayout = b.expectedFill + expectedCoupon;

      const before = await fhevm.userDecryptEuint(
        FhevmType.euint64,
        await token.confidentialBalanceOf(lender.address),
        tokenAddr,
        lender
      );
      await book.connect(lender).claimRepayment(0, i);
      const after = await fhevm.userDecryptEuint(
        FhevmType.euint64,
        await token.confidentialBalanceOf(lender.address),
        tokenAddr,
        lender
      );
      expect(after - before).to.equal(expectedPayout);

      // Duplicate claim yields 0
      await book.connect(lender).claimRepayment(0, i);
      const afterDup = await fhevm.userDecryptEuint(
        FhevmType.euint64,
        await token.confidentialBalanceOf(lender.address),
        tokenAddr,
        lender
      );
      expect(afterDup - after).to.equal(0n);
    }
  });
});
