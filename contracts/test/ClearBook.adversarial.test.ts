import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import type { ClearBook, MockERC7984 } from "../typechain-types";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

const USDC = (amount: number | bigint) => BigInt(amount) * 1_000_000n;
const TIER_RATES: [number, number, number, number, number] = [600, 750, 900, 1050, 1200];
const MAX_TICKET = 10_000_000n * 1_000_000n;
const MAX_FACILITY_PRINCIPAL = 25_000_000n * 1_000_000n;
const MAX_RATE_BPS = 2000;
const MAX_TENOR_DAYS = 365;
const COUPON_DENOM = 3_650_000n;
const MIN_GRACE = 3600;
const MAX_GRACE = 30 * 86400;

describe("ClearBook - Adversarial QA Suite", function () {
  let token: MockERC7984;
  let book: ClearBook;
  let issuer: HardhatEthersSigner;
  let lenderA: HardhatEthersSigner;
  let lenderB: HardhatEthersSigner;
  let lenderC: HardhatEthersSigner;
  let auditor: HardhatEthersSigner;
  let stranger: HardhatEthersSigner;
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
    return fhevm.createEncryptedInput(bookAddr, signer.address).add64(amount).encrypt();
  }

  async function createFacility(opts?: {
    target?: bigint;
    maxRate?: number;
    tenorDays?: number;
    tiers?: [number, number, number, number, number];
    closeDelta?: number;
    gracePeriod?: number;
    name?: string;
  }) {
    const closeTime = (await time.latest()) + (opts?.closeDelta ?? 3600);
    const gracePeriod = opts?.gracePeriod ?? MIN_GRACE;
    const enc = await encryptFacilityParams(
      opts?.target ?? USDC(500_000),
      opts?.maxRate ?? 1000,
      issuer
    );
    await book
      .connect(issuer)
      .createFacility(
        opts?.name ?? "Adversarial Facility",
        opts?.tiers ?? TIER_RATES,
        opts?.tenorDays ?? 90,
        closeTime,
        gracePeriod,
        enc.handles[0],
        enc.handles[1],
        enc.inputProof
      );
    return { closeTime, gracePeriod };
  }

  async function decryptBalance(signer: HardhatEthersSigner): Promise<bigint> {
    const handle = await token.confidentialBalanceOf(signer.address);
    return fhevm.userDecryptEuint(FhevmType.euint64, handle, tokenAddr, signer);
  }

  async function decryptUint(handle: string, signer: HardhatEthersSigner): Promise<bigint> {
    return fhevm.userDecryptEuint(FhevmType.euint64, handle, bookAddr, signer);
  }

  beforeEach(async function () {
    [issuer, lenderA, lenderB, lenderC, auditor, stranger] = await ethers.getSigners();

    const tokenFactory = await ethers.getContractFactory("MockERC7984");
    token = (await tokenFactory.deploy("Confidential USDC", "cUSDC")) as unknown as MockERC7984;
    await token.waitForDeployment();
    tokenAddr = await token.getAddress();

    const bookFactory = await ethers.getContractFactory("ClearBook");
    book = (await bookFactory.deploy(tokenAddr)) as unknown as ClearBook;
    await book.waitForDeployment();
    bookAddr = await book.getAddress();

    const until = (await time.latest()) + 86400 * 60;
    for (const s of [issuer, lenderA, lenderB, lenderC, stranger]) {
      await token.connect(s).setOperator(bookAddr, until);
    }

    await token.mint(issuer.address, USDC(40_000_000));
    await token.mint(lenderA.address, USDC(30_000_000));
    await token.mint(lenderB.address, USDC(15_000_000));
    await token.mint(lenderC.address, USDC(15_000_000));
  });

  describe("1. Zero-allocation clearing", function () {
    it("fills 0 when maxRateBps=500 and all lenders bid 600..1200 bps, refunds 100%, draws 0, repays 0 cleanly", async function () {
      await createFacility({
        target: USDC(300_000),
        maxRate: 500,
        tiers: [600, 750, 900, 1050, 1200],
        tenorDays: 90,
      });

      const balABefore = await decryptBalance(lenderA);
      const balBBefore = await decryptBalance(lenderB);
      const balCBefore = await decryptBalance(lenderC);
      const issuerBefore = await decryptBalance(issuer);

      const encA = await encryptAmount(USDC(100_000), lenderA);
      await book.connect(lenderA).submitTicket(0, 0, encA.handles[0], encA.inputProof);

      const encB = await encryptAmount(USDC(150_000), lenderB);
      await book.connect(lenderB).submitTicket(0, 2, encB.handles[0], encB.inputProof);

      const encC = await encryptAmount(USDC(200_000), lenderC);
      await book.connect(lenderC).submitTicket(0, 4, encC.handles[0], encC.inputProof);

      await book.connect(issuer).clearBook(0);

      const fh = await book.getFacilityHandles(0);
      expect(await decryptUint(fh.totalRaised, issuer)).to.equal(0n);
      expect(await decryptUint(fh.totalInterestOwed, issuer)).to.equal(0n);
      expect(await decryptUint(fh.totalRepaymentOwed, issuer)).to.equal(0n);

      // drawProceeds transfers 0
      await book.connect(issuer).drawProceeds(0);
      expect(await decryptBalance(issuer)).to.equal(issuerBefore);

      // Lenders claim 100% refunds
      await book.connect(lenderA).claimRefund(0, 0);
      await book.connect(lenderB).claimRefund(0, 1);
      await book.connect(lenderC).claimRefund(0, 2);

      expect(await decryptBalance(lenderA)).to.equal(balABefore);
      expect(await decryptBalance(lenderB)).to.equal(balBBefore);
      expect(await decryptBalance(lenderC)).to.equal(balCBefore);

      // repayFacility with 0 succeeds cleanly and flips repaidFlag to true
      const encZero = await encryptAmount(0n, issuer);
      await book.connect(issuer).repayFacility(0, encZero.handles[0], encZero.inputProof);
      const fhAfter = await book.getFacilityHandles(0);
      expect(await fhevm.publicDecryptEbool(fhAfter.repaidFlag)).to.equal(true);
      expect(await decryptBalance(issuer)).to.equal(issuerBefore);

      // claimRepayment transfers 0 cleanly
      await book.connect(lenderA).claimRepayment(0, 0);
      expect(await decryptBalance(lenderA)).to.equal(balABefore);
    });
  });

  describe("2. Exact boundary stress", function () {
    it("accepts exact MAX_TICKET ($10M) and clamps MAX_TICKET + 1", async function () {
      await createFacility({ target: MAX_FACILITY_PRINCIPAL, maxRate: MAX_RATE_BPS, tenorDays: MAX_TENOR_DAYS });

      const balABefore = await decryptBalance(lenderA);
      const encExact = await encryptAmount(MAX_TICKET, lenderA);
      await book.connect(lenderA).submitTicket(0, 0, encExact.handles[0], encExact.inputProof);

      const th0 = await book.getTicketHandles(0, 0);
      expect(await decryptUint(th0.committed, lenderA)).to.equal(MAX_TICKET);
      expect(balABefore - (await decryptBalance(lenderA))).to.equal(MAX_TICKET);

      const balBBefore = await decryptBalance(lenderB);
      const encOver = await encryptAmount(MAX_TICKET + 1n, lenderB);
      await book.connect(lenderB).submitTicket(0, 1, encOver.handles[0], encOver.inputProof);

      const th1 = await book.getTicketHandles(0, 1);
      expect(await decryptUint(th1.committed, lenderB)).to.equal(MAX_TICKET);
      expect(balBBefore - (await decryptBalance(lenderB))).to.equal(MAX_TICKET);
    });

    it("caps targetPrincipal at MAX_FACILITY_PRINCIPAL ($25M) and handles MAX_RATE_BPS=2000, MAX_TENOR_DAYS=365 without overflow", async function () {
      // Request $30M target (above $25M cap) with max rate 2000 bps and max tenor 365 days
      await createFacility({
        target: MAX_FACILITY_PRINCIPAL + USDC(5_000_000),
        maxRate: MAX_RATE_BPS,
        tenorDays: MAX_TENOR_DAYS,
        tiers: [1600, 1700, 1800, 1900, MAX_RATE_BPS],
      });

      const fh0 = await book.getFacilityHandles(0);
      expect(await decryptUint(fh0.targetPrincipal, issuer)).to.equal(MAX_FACILITY_PRINCIPAL);

      // Submit 3 x $10M tickets = $30M at 2000 bps -> should cap fill at $25M total
      const enc1 = await encryptAmount(MAX_TICKET, lenderA);
      await book.connect(lenderA).submitTicket(0, 4, enc1.handles[0], enc1.inputProof);
      const enc2 = await encryptAmount(MAX_TICKET, lenderB);
      await book.connect(lenderB).submitTicket(0, 4, enc2.handles[0], enc2.inputProof);
      const enc3 = await encryptAmount(MAX_TICKET, lenderC);
      await book.connect(lenderC).submitTicket(0, 4, enc3.handles[0], enc3.inputProof);

      await book.connect(issuer).clearBook(0);

      const fhAfter = await book.getFacilityHandles(0);
      const raised = await decryptUint(fhAfter.totalRaised, issuer);
      const interest = await decryptUint(fhAfter.totalInterestOwed, issuer);
      const owed = await decryptUint(fhAfter.totalRepaymentOwed, issuer);

      // At 2000 bps (20%) for 365 days, interest on $25M is exactly $5M
      const expectedInterest = (MAX_FACILITY_PRINCIPAL * BigInt(MAX_RATE_BPS) * BigInt(MAX_TENOR_DAYS)) / COUPON_DENOM;
      expect(raised).to.equal(MAX_FACILITY_PRINCIPAL);
      expect(interest).to.equal(expectedInterest);
      expect(owed).to.equal(MAX_FACILITY_PRINCIPAL + expectedInterest);
    });

    it("accepts a 0-amount ticket submission cleanly and clears to 0 fill", async function () {
      await createFacility({ target: USDC(100_000), maxRate: 1000, tenorDays: 30 });
      const balBefore = await decryptBalance(lenderA);

      const encZero = await encryptAmount(0n, lenderA);
      await book.connect(lenderA).submitTicket(0, 0, encZero.handles[0], encZero.inputProof);
      expect(await decryptBalance(lenderA)).to.equal(balBefore);

      await book.connect(issuer).clearBook(0);
      const th = await book.getTicketHandles(0, 0);
      expect(await decryptUint(th.committed, lenderA)).to.equal(0n);
      expect(await decryptUint(th.filled, lenderA)).to.equal(0n);
      expect(await decryptUint(th.refunded, lenderA)).to.equal(0n);
    });
  });

  describe("3. Multi-ticket same lender across multiple tiers", function () {
    it("handles 3 independent tickets (tiers 0, 2, 4) for refund, repayment, and scoped audit ACL", async function () {
      // Tiers: [600, 750, 900, 1050, 1200]; maxRate = 900; target = $150k
      const tenorDays = 100;
      await createFacility({
        target: USDC(150_000),
        maxRate: 900,
        tenorDays,
        tiers: TIER_RATES,
      });

      const balStart = await decryptBalance(lenderA);

      // Ticket #0: tier 0 (600 bps), $100k -> fills $100k, refund $0
      const enc0 = await encryptAmount(USDC(100_000), lenderA);
      await book.connect(lenderA).submitTicket(0, 0, enc0.handles[0], enc0.inputProof);

      // Ticket #1: tier 2 (900 bps), $100k -> fills $50k, refund $50k
      const enc1 = await encryptAmount(USDC(100_000), lenderA);
      await book.connect(lenderA).submitTicket(0, 2, enc1.handles[0], enc1.inputProof);

      // Ticket #2: tier 4 (1200 bps), $80k -> above maxRate 900 -> fills $0, refund $80k
      const enc2 = await encryptAmount(USDC(80_000), lenderA);
      await book.connect(lenderA).submitTicket(0, 4, enc2.handles[0], enc2.inputProof);

      expect(balStart - (await decryptBalance(lenderA))).to.equal(USDC(280_000));

      await book.connect(issuer).clearBook(0);

      // Grant auditor access ONLY to ticket #2
      await book.connect(lenderA).grantTicketAuditAccess(0, 2, auditor.address);
      const th2 = await book.getTicketHandles(0, 2);
      expect(await decryptUint(th2.committed, auditor)).to.equal(USDC(80_000));
      expect(await decryptUint(th2.filled, auditor)).to.equal(0n);
      expect(await decryptUint(th2.refunded, auditor)).to.equal(USDC(80_000));

      // Auditor MUST NOT be able to decrypt ticket #0
      const th0 = await book.getTicketHandles(0, 0);
      await expect(decryptUint(th0.committed, auditor)).to.be.rejected;
      await expect(decryptUint(th0.filled, auditor)).to.be.rejected;

      // Independent claimRefund per ticket
      const balBeforeRef = await decryptBalance(lenderA);
      await book.connect(lenderA).claimRefund(0, 2);
      expect((await decryptBalance(lenderA)) - balBeforeRef).to.equal(USDC(80_000));

      await book.connect(lenderA).claimRefund(0, 1);
      expect((await decryptBalance(lenderA)) - balBeforeRef).to.equal(USDC(130_000));

      await book.connect(lenderA).claimRefund(0, 0);
      expect((await decryptBalance(lenderA)) - balBeforeRef).to.equal(USDC(130_000));

      // Duplicate refund on ticket #1 must revert while others still work (already tested above)
      await expect(book.connect(lenderA).claimRefund(0, 1)).to.be.revertedWithCustomError(
        book,
        "AlreadyClaimed"
      );

      // Repay exact owed
      const fh = await book.getFacilityHandles(0);
      const exactOwed = await decryptUint(fh.totalRepaymentOwed, issuer);
      const encRepay = await encryptAmount(exactOwed, issuer);
      await book.connect(issuer).repayFacility(0, encRepay.handles[0], encRepay.inputProof);

      // Independent claimRepayment per ticket
      const coupon0 = (USDC(100_000) * BigInt(TIER_RATES[0]) * BigInt(tenorDays)) / COUPON_DENOM;
      const coupon1 = (USDC(50_000) * BigInt(TIER_RATES[2]) * BigInt(tenorDays)) / COUPON_DENOM;

      const balBeforeRep = await decryptBalance(lenderA);
      await book.connect(lenderA).claimRepayment(0, 0);
      expect((await decryptBalance(lenderA)) - balBeforeRep).to.equal(USDC(100_000) + coupon0);

      await book.connect(lenderA).claimRepayment(0, 1);
      expect((await decryptBalance(lenderA)) - balBeforeRep).to.equal(
        USDC(100_000) + coupon0 + USDC(50_000) + coupon1
      );

      await book.connect(lenderA).claimRepayment(0, 2);
      expect((await decryptBalance(lenderA)) - balBeforeRep).to.equal(
        USDC(100_000) + coupon0 + USDC(50_000) + coupon1
      );
    });
  });

  describe("4. Access control & state machine abuse", function () {
    it("enforces issuer-only clearBook BEFORE and AFTER closeTime (documents non-permissionless behavior)", async function () {
      const { closeTime } = await createFacility({ closeDelta: 600 });
      const enc = await encryptAmount(USDC(50_000), lenderA);
      await book.connect(lenderA).submitTicket(0, 0, enc.handles[0], enc.inputProof);

      // Before closeTime: non-issuer reverts Unauthorized
      await expect(book.connect(stranger).clearBook(0)).to.be.revertedWithCustomError(
        book,
        "Unauthorized"
      );

      // After closeTime: ClearBook.sol STILL restricts clearBook to issuer (NOT permissionless)
      await time.increaseTo(closeTime + 10);
      await expect(book.connect(stranger).clearBook(0)).to.be.revertedWithCustomError(
        book,
        "Unauthorized"
      );
    });

    it("reverts duplicate drawProceeds and duplicate claimRefund", async function () {
      await createFacility();
      const enc = await encryptAmount(USDC(50_000), lenderA);
      await book.connect(lenderA).submitTicket(0, 0, enc.handles[0], enc.inputProof);
      await book.connect(issuer).clearBook(0);

      await book.connect(issuer).drawProceeds(0);
      await expect(book.connect(issuer).drawProceeds(0)).to.be.revertedWithCustomError(
        book,
        "AlreadyClaimed"
      );

      await book.connect(lenderA).claimRefund(0, 0);
      await expect(book.connect(lenderA).claimRefund(0, 0)).to.be.revertedWithCustomError(
        book,
        "AlreadyClaimed"
      );
    });

    it("enforces cancelFacility permissions and state guards", async function () {
      const { closeTime, gracePeriod } = await createFacility({
        closeDelta: 600,
        gracePeriod: MIN_GRACE,
      });
      const enc = await encryptAmount(USDC(50_000), lenderA);
      await book.connect(lenderA).submitTicket(0, 0, enc.handles[0], enc.inputProof);

      // Non-issuer before closeTime -> GracePeriodNotElapsed
      await expect(book.connect(stranger).cancelFacility(0)).to.be.revertedWithCustomError(
        book,
        "GracePeriodNotElapsed"
      );

      // Non-issuer after closeTime but inside grace period -> GracePeriodNotElapsed
      await time.increaseTo(closeTime + 60);
      await expect(book.connect(stranger).cancelFacility(0)).to.be.revertedWithCustomError(
        book,
        "GracePeriodNotElapsed"
      );

      // Non-issuer after closeTime + gracePeriod -> succeeds
      await time.increaseTo(closeTime + gracePeriod + 1);
      await book.connect(stranger).cancelFacility(0);
      const fv = await book.getFacility(0);
      expect(fv.state).to.equal(2); // Cancelled

      // Lender claims cancelled refund once; duplicate reverts AlreadyClaimed
      await book.connect(lenderA).claimCancelledRefund(0, 0);
      await expect(
        book.connect(lenderA).claimCancelledRefund(0, 0)
      ).to.be.revertedWithCustomError(book, "AlreadyClaimed");

      // Create second facility and clear it; issuer cannot cancel after clearBook
      await createFacility({ name: "Cleared Cannot Cancel" });
      const enc2 = await encryptAmount(USDC(25_000), lenderB);
      await book.connect(lenderB).submitTicket(1, 0, enc2.handles[0], enc2.inputProof);
      await book.connect(issuer).clearBook(1);
      await expect(book.connect(issuer).cancelFacility(1)).to.be.revertedWithCustomError(
        book,
        "InvalidState"
      );
    });

    it("handles repayFacility(owed-1, owed+1, 0, exact, duplicate exact) and premature claimRepayment safely", async function () {
      const tenorDays = 60;
      const bid = USDC(100_000);
      await createFacility({ target: bid, maxRate: 1000, tenorDays });

      const encBid = await encryptAmount(bid, lenderA);
      await book.connect(lenderA).submitTicket(0, 1, encBid.handles[0], encBid.inputProof); // 750 bps
      await book.connect(issuer).clearBook(0);

      // Before ANY repayment submission: claimRepayment must revert InvalidState
      await expect(book.connect(lenderA).claimRepayment(0, 0)).to.be.revertedWithCustomError(
        book,
        "InvalidState"
      );

      const expectedCoupon = (bid * BigInt(TIER_RATES[1]) * BigInt(tenorDays)) / COUPON_DENOM;
      const owed = bid + expectedCoupon;
      const issuerBefore = await decryptBalance(issuer);

      // owed - 1 -> refunded, repaidFlag false
      const encMinus1 = await encryptAmount(owed - 1n, issuer);
      await book.connect(issuer).repayFacility(0, encMinus1.handles[0], encMinus1.inputProof);
      expect(await decryptBalance(issuer)).to.equal(issuerBefore);
      expect(await fhevm.publicDecryptEbool((await book.getFacilityHandles(0)).repaidFlag)).to.equal(false);

      // Premature claimRepayment transfers 0 AND does NOT burn claim
      const lenderBefore = await decryptBalance(lenderA);
      await book.connect(lenderA).claimRepayment(0, 0);
      expect(await decryptBalance(lenderA)).to.equal(lenderBefore);

      // owed + 1 -> refunded, repaidFlag false
      const encPlus1 = await encryptAmount(owed + 1n, issuer);
      await book.connect(issuer).repayFacility(0, encPlus1.handles[0], encPlus1.inputProof);
      expect(await decryptBalance(issuer)).to.equal(issuerBefore);
      expect(await fhevm.publicDecryptEbool((await book.getFacilityHandles(0)).repaidFlag)).to.equal(false);

      // 0 -> refunded, repaidFlag false
      const encZero = await encryptAmount(0n, issuer);
      await book.connect(issuer).repayFacility(0, encZero.handles[0], encZero.inputProof);
      expect(await decryptBalance(issuer)).to.equal(issuerBefore);
      expect(await fhevm.publicDecryptEbool((await book.getFacilityHandles(0)).repaidFlag)).to.equal(false);

      // exact owed -> kept, repaidFlag flips true
      const encExact = await encryptAmount(owed, issuer);
      await book.connect(issuer).repayFacility(0, encExact.handles[0], encExact.inputProof);
      expect(issuerBefore - (await decryptBalance(issuer))).to.equal(owed);
      expect(await fhevm.publicDecryptEbool((await book.getFacilityHandles(0)).repaidFlag)).to.equal(true);

      // duplicate exact owed -> refunded, zero extra trapped funds
      const encDup = await encryptAmount(owed, issuer);
      await book.connect(issuer).repayFacility(0, encDup.handles[0], encDup.inputProof);
      expect(issuerBefore - (await decryptBalance(issuer))).to.equal(owed);

      // Now lender claims exact principal + coupon
      await book.connect(lenderA).claimRepayment(0, 0);
      expect((await decryptBalance(lenderA)) - lenderBefore).to.equal(owed);

      // Duplicate claimRepayment transfers 0
      await book.connect(lenderA).claimRepayment(0, 0);
      expect((await decryptBalance(lenderA)) - lenderBefore).to.equal(owed);
    });

    it("enforces BookClosed, BookFull (MAX_TICKETS=8), InvalidTierIndex, and NoTicketsSubmitted", async function () {
      const { closeTime } = await createFacility({ closeDelta: 1200 });

      await expect(book.connect(issuer).clearBook(0)).to.be.revertedWithCustomError(
        book,
        "NoTicketsSubmitted"
      );

      const enc = await encryptAmount(USDC(10_000), lenderA);
      await expect(
        book.connect(lenderA).submitTicket(0, 5, enc.handles[0], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidTierIndex");

      for (let i = 0; i < 8; i++) {
        const e = await encryptAmount(USDC(1_000), lenderA);
        await book.connect(lenderA).submitTicket(0, i % 5, e.handles[0], e.inputProof);
      }

      const enc9 = await encryptAmount(USDC(1_000), lenderA);
      await expect(
        book.connect(lenderA).submitTicket(0, 0, enc9.handles[0], enc9.inputProof)
      ).to.be.revertedWithCustomError(book, "BookFull");

      // Second facility: submitTicket after closeTime reverts BookClosed
      await createFacility({ name: "Closing Soon", closeDelta: 60 });
      await time.increaseTo(closeTime + 100);
      const encLate = await encryptAmount(USDC(1_000), lenderB);
      await expect(
        book.connect(lenderB).submitTicket(1, 0, encLate.handles[0], encLate.inputProof)
      ).to.be.revertedWithCustomError(book, "BookClosed");
    });
  });

  describe("5. Invalid createFacility inputs", function () {
    it("reverts on unsorted, duplicate, zero, and >2000 tierRatesBps, bad tenor, past closeTime, and out-of-range gracePeriod", async function () {
      const now = await time.latest();
      const enc = await encryptFacilityParams(USDC(100_000), 900, issuer);

      // Unsorted
      await expect(
        book.connect(issuer).createFacility("Unsorted", [600, 900, 750, 1050, 1200], 30, now + 3600, MIN_GRACE, enc.handles[0], enc.handles[1], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidTierRates");

      // Duplicate
      await expect(
        book.connect(issuer).createFacility("Duplicate", [600, 600, 900, 1050, 1200], 30, now + 3600, MIN_GRACE, enc.handles[0], enc.handles[1], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidTierRates");

      // Zero rate
      await expect(
        book.connect(issuer).createFacility("ZeroRate", [0, 600, 900, 1050, 1200], 30, now + 3600, MIN_GRACE, enc.handles[0], enc.handles[1], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidTierRates");

      // Rate > 2000
      await expect(
        book.connect(issuer).createFacility("HighRate", [600, 750, 900, 1050, 2001], 30, now + 3600, MIN_GRACE, enc.handles[0], enc.handles[1], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidTierRates");

      // Tenor == 0
      await expect(
        book.connect(issuer).createFacility("ZeroTenor", TIER_RATES, 0, now + 3600, MIN_GRACE, enc.handles[0], enc.handles[1], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidTenor");

      // Tenor > 365
      await expect(
        book.connect(issuer).createFacility("LongTenor", TIER_RATES, 366, now + 3600, MIN_GRACE, enc.handles[0], enc.handles[1], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidTenor");

      // closeTime <= block.timestamp
      await expect(
        book.connect(issuer).createFacility("PastClose", TIER_RATES, 30, now, MIN_GRACE, enc.handles[0], enc.handles[1], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidCloseTime");

      // gracePeriod < MIN_GRACE
      await expect(
        book.connect(issuer).createFacility("ShortGrace", TIER_RATES, 30, now + 3600, MIN_GRACE - 1, enc.handles[0], enc.handles[1], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidGracePeriod");

      // gracePeriod > MAX_GRACE
      await expect(
        book.connect(issuer).createFacility("LongGrace", TIER_RATES, 30, now + 3600, MAX_GRACE + 1, enc.handles[0], enc.handles[1], enc.inputProof)
      ).to.be.revertedWithCustomError(book, "InvalidGracePeriod");
    });
  });
});
