import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import type { ClearBook, MockERC7984 } from "../typechain-types";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

const USDC = (amount: number) => BigInt(amount) * 1_000_000n;
const TIER_RATES: [number, number, number, number, number] = [500, 700, 900, 1100, 1300];
const MAX_TICKET = 10_000_000n * 1_000_000n;
const COUPON_DENOM = 3_650_000n;

describe("ClearBook - Security, Edge Cases & ACL Isolation", function () {
  let token: MockERC7984;
  let book: ClearBook;
  let issuer: HardhatEthersSigner;
  let lenderA: HardhatEthersSigner;
  let lenderB: HardhatEthersSigner;
  let auditor: HardhatEthersSigner;
  let stranger: HardhatEthersSigner;
  let tokenAddr: string;
  let bookAddr: string;

  async function encryptFacilityParams(targetPrincipal: bigint, maxRateBps: number, signer: HardhatEthersSigner) {
    return fhevm.createEncryptedInput(bookAddr, signer.address).add64(targetPrincipal).add16(maxRateBps).encrypt();
  }

  async function encryptAmount(amount: bigint, signer: HardhatEthersSigner) {
    return fhevm.createEncryptedInput(bookAddr, signer.address).add64(amount).encrypt();
  }

  async function createBasicFacility(target = USDC(100_000), maxRate = 1000, tenorDays = 30) {
    const closeTime = (await time.latest()) + 3600;
    const gracePeriod = 3600;
    const enc = await encryptFacilityParams(target, maxRate, issuer);
    await book
      .connect(issuer)
      .createFacility("Security Test Facility", TIER_RATES, tenorDays, closeTime, gracePeriod, enc.handles[0], enc.handles[1], enc.inputProof);
    return { closeTime, gracePeriod, tenorDays };
  }

  async function decryptBalance(signer: HardhatEthersSigner): Promise<bigint> {
    const handle = await token.confidentialBalanceOf(signer.address);
    return fhevm.userDecryptEuint(FhevmType.euint64, handle, tokenAddr, signer);
  }

  beforeEach(async function () {
    const signers = await ethers.getSigners();
    [issuer, lenderA, lenderB, auditor, stranger] = signers;

    const tokenFactory = await ethers.getContractFactory("MockERC7984");
    token = (await tokenFactory.deploy("Confidential USDC", "cUSDC")) as unknown as MockERC7984;
    await token.waitForDeployment();
    tokenAddr = await token.getAddress();

    const bookFactory = await ethers.getContractFactory("ClearBook");
    book = (await bookFactory.deploy(tokenAddr)) as unknown as ClearBook;
    await book.waitForDeployment();
    bookAddr = await book.getAddress();

    const until = (await time.latest()) + 86400 * 30;
    for (const s of [issuer, lenderA, lenderB, stranger]) {
      await token.connect(s).setOperator(bookAddr, until);
    }
    await token.mint(issuer.address, USDC(500_000));
    await token.mint(lenderA.address, USDC(15_000_000));
    await token.mint(lenderB.address, USDC(100_000));
  });

  it("rejects zero settlement token and invalid createFacility params", async function () {
    const bookFactory = await ethers.getContractFactory("ClearBook");
    await expect(bookFactory.deploy(ethers.ZeroAddress)).to.be.revertedWithCustomError(book, "ZeroAddress");

    const now = await time.latest();
    const enc = await encryptFacilityParams(USDC(100_000), 900, issuer);

    await expect(
      book.connect(issuer).createFacility("Bad Tenor", TIER_RATES, 0, now + 3600, 3600, enc.handles[0], enc.handles[1], enc.inputProof)
    ).to.be.revertedWithCustomError(book, "InvalidTenor");

    await expect(
      book.connect(issuer).createFacility("Bad Close", TIER_RATES, 30, now - 1, 3600, enc.handles[0], enc.handles[1], enc.inputProof)
    ).to.be.revertedWithCustomError(book, "InvalidCloseTime");

    await expect(
      book.connect(issuer).createFacility("Bad Grace", TIER_RATES, 30, now + 3600, 60, enc.handles[0], enc.handles[1], enc.inputProof)
    ).to.be.revertedWithCustomError(book, "InvalidGracePeriod");

    await expect(
      book.connect(issuer).createFacility("Bad Tiers", [500, 500, 700, 900, 1100], 30, now + 3600, 3600, enc.handles[0], enc.handles[1], enc.inputProof)
    ).to.be.revertedWithCustomError(book, "InvalidTierRates");

    await expect(
      book.connect(issuer).createFacility("High Tier", [500, 700, 900, 1100, 2001], 30, now + 3600, 3600, enc.handles[0], enc.handles[1], enc.inputProof)
    ).to.be.revertedWithCustomError(book, "InvalidTierRates");
  });

  it("clamps ticket above MAX_TICKET ($10M) and instantly refunds excess", async function () {
    await createBasicFacility(USDC(15_000_000), 1000, 30);

    const balBefore = await decryptBalance(lenderA);
    const enc = await encryptAmount(USDC(12_000_000), lenderA);
    await book.connect(lenderA).submitTicket(0, 0, enc.handles[0], enc.inputProof);
    const balAfter = await decryptBalance(lenderA);

    expect(balBefore - balAfter).to.equal(MAX_TICKET);

    const th = await book.getTicketHandles(0, 0);
    const committed = await fhevm.userDecryptEuint(FhevmType.euint64, th.committed, bookAddr, lenderA);
    expect(committed).to.equal(MAX_TICKET);
  });

  it("credits 0 on underfunded silent-0 bid (no phantom fill)", async function () {
    await createBasicFacility(USDC(100_000), 1000, 30);

    // stranger has 0 cUSDC
    const enc = await encryptAmount(USDC(50_000), stranger);
    await book.connect(stranger).submitTicket(0, 0, enc.handles[0], enc.inputProof);

    const th = await book.getTicketHandles(0, 0);
    expect(await fhevm.userDecryptEuint(FhevmType.euint64, th.committed, bookAddr, stranger)).to.equal(0n);

    await book.connect(issuer).clearBook(0);
    const fh = await book.getFacilityHandles(0);
    expect(await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalRaised, bookAddr, issuer)).to.equal(0n);

    const thAfter = await book.getTicketHandles(0, 0);
    expect(await fhevm.userDecryptEuint(FhevmType.euint64, thAfter.filled, bookAddr, stranger)).to.equal(0n);
  });

  it("handles underfunded, overfunded, duplicate repayment refunds and premature claimRepayment safely", async function () {
    const tenorDays = 30;
    const bidAmount = USDC(50_000);
    await createBasicFacility(bidAmount, 1000, tenorDays);

    const encBid = await encryptAmount(bidAmount, lenderB);
    await book.connect(lenderB).submitTicket(0, 1, encBid.handles[0], encBid.inputProof); // 7% tier
    await book.connect(issuer).clearBook(0);

    const expectedInterest = (bidAmount * BigInt(TIER_RATES[1]) * BigInt(tenorDays)) / COUPON_DENOM;
    const exactRepay = bidAmount + expectedInterest;

    // 1. Underfunded repayment -> 100% instant refund, repaidFlag stays false
    const issuerBefore = await decryptBalance(issuer);
    const encUnder = await encryptAmount(exactRepay - 1_000n, issuer);
    await book.connect(issuer).repayFacility(0, encUnder.handles[0], encUnder.inputProof);
    expect(await decryptBalance(issuer)).to.equal(issuerBefore);
    const fh1 = await book.getFacilityHandles(0);
    expect(await fhevm.publicDecryptEbool(fh1.repaidFlag)).to.equal(false);

    // 2. Premature claimRepayment transfers 0 AND leaves claim intact
    const lenderBefore = await decryptBalance(lenderB);
    await book.connect(lenderB).claimRepayment(0, 0);
    expect(await decryptBalance(lenderB)).to.equal(lenderBefore);

    // 3. Overfunded repayment -> 100% instant refund, repaidFlag stays false
    const encOver = await encryptAmount(exactRepay + 5_000n, issuer);
    await book.connect(issuer).repayFacility(0, encOver.handles[0], encOver.inputProof);
    expect(await decryptBalance(issuer)).to.equal(issuerBefore);
    const fh2 = await book.getFacilityHandles(0);
    expect(await fhevm.publicDecryptEbool(fh2.repaidFlag)).to.equal(false);

    // 4. Exact repayment -> succeeds, repaidFlag flips true
    const encExact = await encryptAmount(exactRepay, issuer);
    await book.connect(issuer).repayFacility(0, encExact.handles[0], encExact.inputProof);
    expect(issuerBefore - (await decryptBalance(issuer))).to.equal(exactRepay);
    const fh3 = await book.getFacilityHandles(0);
    expect(await fhevm.publicDecryptEbool(fh3.repaidFlag)).to.equal(true);

    // 5. Duplicate repayment -> 100% instant refund
    const issuerAfterExact = await decryptBalance(issuer);
    const encDup = await encryptAmount(exactRepay, issuer);
    await book.connect(issuer).repayFacility(0, encDup.handles[0], encDup.inputProof);
    expect(await decryptBalance(issuer)).to.equal(issuerAfterExact);

    // 6. Lender claims full principal + coupon after earlier premature claim
    await book.connect(lenderB).claimRepayment(0, 0);
    expect((await decryptBalance(lenderB)) - lenderBefore).to.equal(exactRepay);
  });

  it("enforces anti-rug cancelFacility and 100% cancelled refund recovery", async function () {
    const { closeTime, gracePeriod } = await createBasicFacility(USDC(100_000), 1000, 30);

    const encBid = await encryptAmount(USDC(40_000), lenderB);
    await book.connect(lenderB).submitTicket(0, 0, encBid.handles[0], encBid.inputProof);

    // Non-issuer cannot cancel before closeTime + gracePeriod
    await expect(book.connect(stranger).cancelFacility(0)).to.be.revertedWithCustomError(book, "GracePeriodNotElapsed");

    // Advance past closeTime + gracePeriod -> anyone can cancel
    await time.increaseTo(closeTime + gracePeriod + 1);
    await expect(book.connect(stranger).cancelFacility(0)).to.emit(book, "FacilityCancelled").withArgs(0, stranger.address);

    const before = await decryptBalance(lenderB);
    await expect(book.connect(lenderB).claimCancelledRefund(0, 0))
      .to.emit(book, "CancelledRefundClaimed")
      .withArgs(0, 0, lenderB.address);
    expect((await decryptBalance(lenderB)) - before).to.equal(USDC(40_000));

    await expect(book.connect(lenderB).claimCancelledRefund(0, 0)).to.be.revertedWithCustomError(book, "AlreadyClaimed");
  });

  it("enforces strict ACL isolation and selective audit disclosure", async function () {
    await createBasicFacility(USDC(100_000), 1000, 30);

    const encA = await encryptAmount(USDC(30_000), lenderA);
    await book.connect(lenderA).submitTicket(0, 0, encA.handles[0], encA.inputProof);

    const encB = await encryptAmount(USDC(50_000), lenderB);
    await book.connect(lenderB).submitTicket(0, 1, encB.handles[0], encB.inputProof);

    await book.connect(issuer).clearBook(0);

    const fh = await book.getFacilityHandles(0);
    const thA = await book.getTicketHandles(0, 0);
    const thB = await book.getTicketHandles(0, 1);

    // Issuer CANNOT decrypt individual lender tickets
    await expect(fhevm.userDecryptEuint(FhevmType.euint64, thA.committed, bookAddr, issuer)).to.be.rejected;
    await expect(fhevm.userDecryptEuint(FhevmType.euint64, thB.filled, bookAddr, issuer)).to.be.rejected;

    // Lender A CANNOT decrypt Lender B's ticket or facility target
    await expect(fhevm.userDecryptEuint(FhevmType.euint64, thB.committed, bookAddr, lenderA)).to.be.rejected;
    await expect(fhevm.userDecryptEuint(FhevmType.euint64, fh.targetPrincipal, bookAddr, lenderA)).to.be.rejected;

    // Unauthorized auditor fails before grant
    await expect(fhevm.userDecryptEuint(FhevmType.euint64, fh.totalRaised, bookAddr, auditor)).to.be.rejected;
    await expect(fhevm.userDecryptEuint(FhevmType.euint64, thA.filled, bookAddr, auditor)).to.be.rejected;

    // Zero address and unauthorized grant guards
    await expect(book.connect(issuer).grantFacilityAuditAccess(0, ethers.ZeroAddress)).to.be.revertedWithCustomError(book, "ZeroAddress");
    await expect(book.connect(lenderA).grantFacilityAuditAccess(0, auditor.address)).to.be.revertedWithCustomError(book, "Unauthorized");
    await expect(book.connect(issuer).grantTicketAuditAccess(0, 0, auditor.address)).to.be.revertedWithCustomError(book, "Unauthorized");

    // Grant facility audit access -> auditor decrypts aggregates, still blocked from individual tickets
    await expect(book.connect(issuer).grantFacilityAuditAccess(0, auditor.address))
      .to.emit(book, "FacilityAuditAccessGranted")
      .withArgs(0, auditor.address);
    expect(await fhevm.userDecryptEuint(FhevmType.euint64, fh.totalRaised, bookAddr, auditor)).to.equal(USDC(80_000));
    await expect(fhevm.userDecryptEuint(FhevmType.euint64, thA.filled, bookAddr, auditor)).to.be.rejected;

    // Grant ticket audit access -> auditor decrypts ticket 0, still blocked from ticket 1
    await expect(book.connect(lenderA).grantTicketAuditAccess(0, 0, auditor.address))
      .to.emit(book, "TicketAuditAccessGranted")
      .withArgs(0, 0, auditor.address);
    expect(await fhevm.userDecryptEuint(FhevmType.euint64, thA.filled, bookAddr, auditor)).to.equal(USDC(30_000));
    await expect(fhevm.userDecryptEuint(FhevmType.euint64, thB.filled, bookAddr, auditor)).to.be.rejected;
  });

  it("reverts on BookFull (9th ticket), NoTicketsSubmitted, and unauthorized clearBook", async function () {
    await createBasicFacility(USDC(100_000), 1000, 30);

    await expect(book.connect(lenderA).clearBook(0)).to.be.revertedWithCustomError(book, "Unauthorized");
    await expect(book.connect(issuer).clearBook(0)).to.be.revertedWithCustomError(book, "NoTicketsSubmitted");

    await expect(
      book.connect(lenderA).submitTicket(0, 5, (await encryptAmount(USDC(1000), lenderA)).handles[0], (await encryptAmount(USDC(1000), lenderA)).inputProof)
    ).to.be.revertedWithCustomError(book, "InvalidTierIndex");

    for (let i = 0; i < 8; i++) {
      const enc = await encryptAmount(USDC(1000), lenderB);
      await book.connect(lenderB).submitTicket(0, i % 5, enc.handles[0], enc.inputProof);
    }

    const enc9 = await encryptAmount(USDC(1000), lenderB);
    await expect(book.connect(lenderB).submitTicket(0, 0, enc9.handles[0], enc9.inputProof)).to.be.revertedWithCustomError(book, "BookFull");
  });
});
