// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {
    FHE,
    ebool,
    euint16,
    euint64,
    externalEuint16,
    externalEuint64
} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";

/**
 * @title ClearBook
 * @notice Confidential institutional credit and corporate bond bookbuilding desk on BNB Chain.
 *         Public: 5 ascending yield tranches, tenor, deadline, grace period, state, ticket count,
 *         and 1-bit repayment solvency flag once submitted.
 *         Confidential: target principal, max APR ceiling, commitments, fills, refunds,
 *         per-tier allocations, total raised, total interest owed, total repayment owed, coupons.
 */
contract ClearBook is ZamaBscConfig {
    uint8 public constant NUM_TIERS = 5;
    uint8 public constant MAX_TICKETS = 8;
    uint64 public constant MAX_TICKET = 10_000_000 * 1e6;
    // Guarantees tierAlloc[t] * MAX_RATE_BPS * MAX_TENOR_DAYS = 1.825e19 < type(uint64).max (1.844e19).
    uint64 public constant MAX_FACILITY_PRINCIPAL = 25_000_000 * 1e6;
    uint16 public constant MAX_RATE_BPS = 2000;
    uint16 public constant MAX_TENOR_DAYS = 365;
    uint64 public constant COUPON_DENOMINATOR = 3_650_000; // 10_000 bps * 365 days
    uint64 public constant MIN_GRACE_PERIOD = 1 hours;
    uint64 public constant MAX_GRACE_PERIOD = 30 days;

    IERC7984 public immutable settlementToken;
    uint256 public facilityCount;

    enum FacilityState {
        Open,
        Cleared,
        Cancelled
    }

    struct Facility {
        address issuer;
        string name;
        uint16[NUM_TIERS] tierRatesBps;
        uint16 tenorDays;
        uint64 closeTime;
        uint64 gracePeriod;
        FacilityState state;
        uint8 ticketCount;
        bool proceedsDrawn;
        bool hasRepaymentSubmission;
        euint64 targetPrincipal;
        euint16 maxRateBps;
        euint64[NUM_TIERS] tierAllocated;
        euint64 totalRaised;
        euint64 totalInterestOwed;
        euint64 totalRepaymentOwed;
        ebool repaidFlag;
    }

    struct Ticket {
        address lender;
        uint8 tierIndex;
        bool refundClaimed;
        euint64 committed;
        euint64 filled;
        euint64 refunded;
        ebool repaymentClaimed;
    }

    struct FacilityView {
        address issuer;
        string name;
        uint16[NUM_TIERS] tierRatesBps;
        uint16 tenorDays;
        uint64 closeTime;
        uint64 gracePeriod;
        FacilityState state;
        uint8 ticketCount;
        bool proceedsDrawn;
        bool hasRepaymentSubmission;
    }

    struct FacilityHandles {
        euint64 targetPrincipal;
        euint16 maxRateBps;
        euint64[NUM_TIERS] tierAllocated;
        euint64 totalRaised;
        euint64 totalInterestOwed;
        euint64 totalRepaymentOwed;
        ebool repaidFlag;
    }

    struct TicketView {
        address lender;
        uint8 tierIndex;
        bool refundClaimed;
    }

    struct TicketHandles {
        euint64 committed;
        euint64 filled;
        euint64 refunded;
        ebool repaymentClaimed;
    }

    mapping(uint256 => Facility) private _facilities;
    mapping(uint256 => mapping(uint8 => Ticket)) private _tickets;

    error ZeroAddress();
    error InvalidTierRates();
    error InvalidTenor();
    error InvalidCloseTime();
    error InvalidGracePeriod();
    error FacilityNotFound();
    error InvalidState();
    error Unauthorized();
    error BookClosed();
    error BookFull();
    error InvalidTierIndex();
    error NoTicketsSubmitted();
    error AlreadyClaimed();
    error GracePeriodNotElapsed();
    error InvalidTicketId();

    event FacilityCreated(
        uint256 indexed facilityId,
        address indexed issuer,
        string name,
        uint16[NUM_TIERS] tierRatesBps,
        uint16 tenorDays,
        uint64 closeTime,
        uint64 gracePeriod
    );
    event TicketSubmitted(
        uint256 indexed facilityId,
        uint8 indexed ticketId,
        address indexed lender,
        uint8 tierIndex
    );
    event BookCleared(uint256 indexed facilityId, uint8 ticketCount);
    event ProceedsDrawn(uint256 indexed facilityId, address indexed issuer);
    event RefundClaimed(
        uint256 indexed facilityId,
        uint8 indexed ticketId,
        address indexed lender
    );
    event RepaymentSubmitted(uint256 indexed facilityId, address indexed issuer);
    event RepaymentClaimed(
        uint256 indexed facilityId,
        uint8 indexed ticketId,
        address indexed lender
    );
    event FacilityCancelled(uint256 indexed facilityId, address indexed caller);
    event CancelledRefundClaimed(
        uint256 indexed facilityId,
        uint8 indexed ticketId,
        address indexed lender
    );
    event FacilityAuditAccessGranted(
        uint256 indexed facilityId,
        address indexed auditor
    );
    event TicketAuditAccessGranted(
        uint256 indexed facilityId,
        uint8 indexed ticketId,
        address indexed auditor
    );

    constructor(IERC7984 settlementToken_) {
        if (address(settlementToken_) == address(0)) revert ZeroAddress();
        settlementToken = settlementToken_;
    }

    function createFacility(
        string calldata name,
        uint16[NUM_TIERS] calldata tierRatesBps,
        uint16 tenorDays,
        uint64 closeTime,
        uint64 gracePeriod,
        externalEuint64 encTargetPrincipal,
        externalEuint16 encMaxRateBps,
        bytes calldata inputProof
    ) external returns (uint256 facilityId) {
        if (tenorDays == 0 || tenorDays > MAX_TENOR_DAYS) revert InvalidTenor();
        if (closeTime <= block.timestamp) revert InvalidCloseTime();
        if (gracePeriod < MIN_GRACE_PERIOD || gracePeriod > MAX_GRACE_PERIOD) {
            revert InvalidGracePeriod();
        }
        for (uint8 i = 0; i < NUM_TIERS; ++i) {
            if (tierRatesBps[i] == 0 || tierRatesBps[i] > MAX_RATE_BPS) {
                revert InvalidTierRates();
            }
            if (i > 0 && tierRatesBps[i] <= tierRatesBps[i - 1]) {
                revert InvalidTierRates();
            }
        }

        facilityId = facilityCount++;
        Facility storage f = _facilities[facilityId];
        f.issuer = msg.sender;
        f.name = name;
        f.tierRatesBps = tierRatesBps;
        f.tenorDays = tenorDays;
        f.closeTime = closeTime;
        f.gracePeriod = gracePeriod;
        f.state = FacilityState.Open;

        euint64 rawTarget = FHE.fromExternal(encTargetPrincipal, inputProof);
        euint64 target = FHE.min(rawTarget, FHE.asEuint64(MAX_FACILITY_PRINCIPAL));
        euint16 maxRate = FHE.fromExternal(encMaxRateBps, inputProof);

        f.targetPrincipal = target;
        f.maxRateBps = maxRate;
        FHE.allowThis(target);
        FHE.allow(target, msg.sender);
        FHE.allowThis(maxRate);
        FHE.allow(maxRate, msg.sender);

        euint64 zero = FHE.asEuint64(0);
        FHE.allowThis(zero);
        for (uint8 t = 0; t < NUM_TIERS; ++t) {
            f.tierAllocated[t] = zero;
        }
        f.totalRaised = zero;
        f.totalInterestOwed = zero;
        f.totalRepaymentOwed = zero;

        ebool notRepaid = FHE.asEbool(false);
        f.repaidFlag = notRepaid;
        FHE.allowThis(notRepaid);
        FHE.allow(notRepaid, msg.sender);

        emit FacilityCreated(
            facilityId,
            msg.sender,
            name,
            tierRatesBps,
            tenorDays,
            closeTime,
            gracePeriod
        );
    }

    /**
     * @notice Direct-call ERC-7984 ticket submission. Requires prior `settlementToken.setOperator`.
     *         Credits only the actual transferred amount, caps at MAX_TICKET, and refunds any excess.
     */
    function submitTicket(
        uint256 facilityId,
        uint8 tierIndex,
        externalEuint64 encAmount,
        bytes calldata inputProof
    ) external returns (uint8 ticketId) {
        Facility storage f = _getFacility(facilityId);
        if (f.state != FacilityState.Open) revert InvalidState();
        if (block.timestamp > f.closeTime) revert BookClosed();
        if (f.ticketCount >= MAX_TICKETS) revert BookFull();
        if (tierIndex >= NUM_TIERS) revert InvalidTierIndex();

        euint64 capped;
        {
            euint64 amount = FHE.fromExternal(encAmount, inputProof);
            FHE.allowTransient(amount, address(settlementToken));
            euint64 transferred = settlementToken.confidentialTransferFrom(
                msg.sender,
                address(this),
                amount
            );

            capped = FHE.min(transferred, FHE.asEuint64(MAX_TICKET));
            euint64 excess = FHE.sub(transferred, capped);
            FHE.allowTransient(excess, address(settlementToken));
            settlementToken.confidentialTransfer(msg.sender, excess);
        }

        ticketId = f.ticketCount++;
        Ticket storage ticket = _tickets[facilityId][ticketId];
        ticket.lender = msg.sender;
        ticket.tierIndex = tierIndex;
        ticket.committed = capped;
        FHE.allowThis(capped);
        FHE.allow(capped, msg.sender);

        {
            euint64 zero = FHE.asEuint64(0);
            ticket.filled = zero;
            ticket.refunded = zero;
            FHE.allowThis(zero);
            FHE.allow(zero, msg.sender);
        }
        {
            ebool notClaimed = FHE.asEbool(false);
            ticket.repaymentClaimed = notClaimed;
            FHE.allowThis(notClaimed);
            FHE.allow(notClaimed, msg.sender);
        }

        emit TicketSubmitted(facilityId, ticketId, msg.sender, tierIndex);
    }

    /**
     * @notice Synchronously clears the entire book in lowest-yield-first (FIFO within tier) order.
     *         Decouples coupon math to 5 parallel per-tier operations to stay well inside HCU limits.
     */
    function clearBook(uint256 facilityId) external {
        Facility storage f = _getFacility(facilityId);
        if (msg.sender != f.issuer) revert Unauthorized();
        if (f.state != FacilityState.Open) revert InvalidState();
        uint8 count = f.ticketCount;
        if (count == 0) revert NoTicketsSubmitted();

        euint64 zero = FHE.asEuint64(0);
        euint64 remaining = f.targetPrincipal;

        ebool[NUM_TIERS] memory tierAllowed;
        euint64[NUM_TIERS] memory tierAlloc;
        bool[NUM_TIERS] memory tierHasTicket;
        for (uint8 i = 0; i < count; ++i) {
            tierHasTicket[_tickets[facilityId][i].tierIndex] = true;
        }
        for (uint8 t = 0; t < NUM_TIERS; ++t) {
            if (tierHasTicket[t]) {
                tierAllowed[t] = FHE.le(FHE.asEuint16(f.tierRatesBps[t]), f.maxRateBps);
            }
            tierAlloc[t] = zero;
        }

        for (uint8 t = 0; t < NUM_TIERS; ++t) {
            if (!tierHasTicket[t]) continue;
            for (uint8 i = 0; i < count; ++i) {
                Ticket storage ticket = _tickets[facilityId][i];
                if (ticket.tierIndex != t) continue;

                euint64 effectiveBid = FHE.select(tierAllowed[t], ticket.committed, zero);
                euint64 fill = FHE.min(effectiveBid, remaining);
                remaining = FHE.sub(remaining, fill);
                euint64 refund = FHE.sub(ticket.committed, fill);

                tierAlloc[t] = FHE.add(tierAlloc[t], fill);

                ticket.filled = fill;
                ticket.refunded = refund;
                FHE.allowThis(fill);
                FHE.allow(fill, ticket.lender);
                FHE.allowThis(refund);
                FHE.allow(refund, ticket.lender);
            }
        }

        euint64 totalRaised = FHE.sub(f.targetPrincipal, remaining);
        euint64 totalInterest = zero;
        for (uint8 t = 0; t < NUM_TIERS; ++t) {
            f.tierAllocated[t] = tierAlloc[t];
            FHE.allowThis(tierAlloc[t]);
            FHE.allow(tierAlloc[t], f.issuer);

            if (!tierHasTicket[t]) continue;
            uint64 rateTenor = uint64(f.tierRatesBps[t]) * uint64(f.tenorDays);
            // Overflow-safe: tierAlloc[t] <= MAX_FACILITY_PRINCIPAL (2.5e13), rateTenor <= 730_000 => product <= 1.825e19 < uint64.max.
            euint64 tierInterest = FHE.div(FHE.mul(tierAlloc[t], rateTenor), COUPON_DENOMINATOR);
            totalInterest = FHE.add(totalInterest, tierInterest);
        }

        euint64 totalRepayment = FHE.add(totalRaised, totalInterest);

        f.totalRaised = totalRaised;
        f.totalInterestOwed = totalInterest;
        f.totalRepaymentOwed = totalRepayment;
        f.state = FacilityState.Cleared;

        FHE.allowThis(totalRaised);
        FHE.allow(totalRaised, f.issuer);
        FHE.allowThis(totalInterest);
        FHE.allow(totalInterest, f.issuer);
        FHE.allowThis(totalRepayment);
        FHE.allow(totalRepayment, f.issuer);

        emit BookCleared(facilityId, count);
    }

    function drawProceeds(uint256 facilityId) external {
        Facility storage f = _getFacility(facilityId);
        if (msg.sender != f.issuer) revert Unauthorized();
        if (f.state != FacilityState.Cleared) revert InvalidState();
        if (f.proceedsDrawn) revert AlreadyClaimed();

        f.proceedsDrawn = true;
        FHE.allowTransient(f.totalRaised, address(settlementToken));
        settlementToken.confidentialTransfer(f.issuer, f.totalRaised);

        emit ProceedsDrawn(facilityId, f.issuer);
    }

    function claimRefund(uint256 facilityId, uint8 ticketId) external {
        Facility storage f = _getFacility(facilityId);
        if (f.state != FacilityState.Cleared) revert InvalidState();
        Ticket storage ticket = _getTicket(f, facilityId, ticketId);
        if (msg.sender != ticket.lender) revert Unauthorized();
        if (ticket.refundClaimed) revert AlreadyClaimed();

        ticket.refundClaimed = true;
        FHE.allowTransient(ticket.refunded, address(settlementToken));
        settlementToken.confidentialTransfer(ticket.lender, ticket.refunded);

        emit RefundClaimed(facilityId, ticketId, ticket.lender);
    }

    /**
     * @notice Confidential exact repayment. Any underfunded, overfunded, silent-0,
     *         or duplicate repayment is immediately refunded in full so funds are never trapped.
     */
    function repayFacility(
        uint256 facilityId,
        externalEuint64 encAmount,
        bytes calldata inputProof
    ) external {
        Facility storage f = _getFacility(facilityId);
        if (msg.sender != f.issuer) revert Unauthorized();
        if (f.state != FacilityState.Cleared) revert InvalidState();

        euint64 amount = FHE.fromExternal(encAmount, inputProof);
        FHE.allowTransient(amount, address(settlementToken));
        euint64 actualTransferred = settlementToken.confidentialTransferFrom(
            msg.sender,
            address(this),
            amount
        );

        ebool isExact = FHE.eq(actualTransferred, f.totalRepaymentOwed);
        ebool newlyRepaid = FHE.and(FHE.not(f.repaidFlag), isExact);
        euint64 refundBack = FHE.select(newlyRepaid, FHE.asEuint64(0), actualTransferred);

        FHE.allowTransient(refundBack, address(settlementToken));
        settlementToken.confidentialTransfer(msg.sender, refundBack);

        ebool updatedFlag = FHE.or(f.repaidFlag, newlyRepaid);
        f.repaidFlag = updatedFlag;
        f.hasRepaymentSubmission = true;

        FHE.allowThis(updatedFlag);
        FHE.allow(updatedFlag, f.issuer);
        FHE.makePubliclyDecryptable(updatedFlag);

        emit RepaymentSubmitted(facilityId, msg.sender);
    }

    /**
     * @notice O(1) lender repayment claim (principal + tier-rate coupon).
     *         If called before exact repayment succeeds, transfers 0 without burning the claim.
     */
    function claimRepayment(uint256 facilityId, uint8 ticketId) external {
        Facility storage f = _getFacility(facilityId);
        if (f.state != FacilityState.Cleared) revert InvalidState();
        if (!f.hasRepaymentSubmission) revert InvalidState();
        Ticket storage ticket = _getTicket(f, facilityId, ticketId);
        if (msg.sender != ticket.lender) revert Unauthorized();

        ebool canClaim = FHE.and(f.repaidFlag, FHE.not(ticket.repaymentClaimed));
        uint64 rateTenor = uint64(f.tierRatesBps[ticket.tierIndex]) * uint64(f.tenorDays);
        // Safe direct euint64 math: ticket.filled <= MAX_TICKET (1e13), rateTenor <= 730_000 => product <= 7.3e18 < uint64.max.
        euint64 coupon = FHE.div(FHE.mul(ticket.filled, rateTenor), COUPON_DENOMINATOR);
        euint64 owed = FHE.add(ticket.filled, coupon);
        euint64 payout = FHE.select(canClaim, owed, FHE.asEuint64(0));

        ebool updatedClaimed = FHE.or(ticket.repaymentClaimed, canClaim);
        ticket.repaymentClaimed = updatedClaimed;
        FHE.allowThis(updatedClaimed);
        FHE.allow(updatedClaimed, ticket.lender);

        FHE.allowTransient(payout, address(settlementToken));
        settlementToken.confidentialTransfer(ticket.lender, payout);

        emit RepaymentClaimed(facilityId, ticketId, ticket.lender);
    }

    function cancelFacility(uint256 facilityId) external {
        Facility storage f = _getFacility(facilityId);
        if (f.state != FacilityState.Open) revert InvalidState();
        if (msg.sender != f.issuer) {
            if (block.timestamp <= f.closeTime + f.gracePeriod) {
                revert GracePeriodNotElapsed();
            }
        }

        f.state = FacilityState.Cancelled;
        emit FacilityCancelled(facilityId, msg.sender);
    }

    function claimCancelledRefund(uint256 facilityId, uint8 ticketId) external {
        Facility storage f = _getFacility(facilityId);
        if (f.state != FacilityState.Cancelled) revert InvalidState();
        Ticket storage ticket = _getTicket(f, facilityId, ticketId);
        if (msg.sender != ticket.lender) revert Unauthorized();
        if (ticket.refundClaimed) revert AlreadyClaimed();

        ticket.refundClaimed = true;
        FHE.allowTransient(ticket.committed, address(settlementToken));
        settlementToken.confidentialTransfer(ticket.lender, ticket.committed);

        emit CancelledRefundClaimed(facilityId, ticketId, ticket.lender);
    }

    function grantFacilityAuditAccess(uint256 facilityId, address auditor) external {
        if (auditor == address(0)) revert ZeroAddress();
        Facility storage f = _getFacility(facilityId);
        if (msg.sender != f.issuer) revert Unauthorized();

        FHE.allow(f.targetPrincipal, auditor);
        FHE.allow(f.maxRateBps, auditor);
        for (uint8 t = 0; t < NUM_TIERS; ++t) {
            FHE.allow(f.tierAllocated[t], auditor);
        }
        FHE.allow(f.totalRaised, auditor);
        FHE.allow(f.totalInterestOwed, auditor);
        FHE.allow(f.totalRepaymentOwed, auditor);
        FHE.allow(f.repaidFlag, auditor);

        emit FacilityAuditAccessGranted(facilityId, auditor);
    }

    function grantTicketAuditAccess(
        uint256 facilityId,
        uint8 ticketId,
        address auditor
    ) external {
        if (auditor == address(0)) revert ZeroAddress();
        Facility storage f = _getFacility(facilityId);
        Ticket storage ticket = _getTicket(f, facilityId, ticketId);
        if (msg.sender != ticket.lender) revert Unauthorized();

        FHE.allow(ticket.committed, auditor);
        FHE.allow(ticket.filled, auditor);
        FHE.allow(ticket.refunded, auditor);
        FHE.allow(ticket.repaymentClaimed, auditor);

        emit TicketAuditAccessGranted(facilityId, ticketId, auditor);
    }

    function getFacility(uint256 facilityId) external view returns (FacilityView memory) {
        Facility storage f = _getFacility(facilityId);
        return
            FacilityView({
                issuer: f.issuer,
                name: f.name,
                tierRatesBps: f.tierRatesBps,
                tenorDays: f.tenorDays,
                closeTime: f.closeTime,
                gracePeriod: f.gracePeriod,
                state: f.state,
                ticketCount: f.ticketCount,
                proceedsDrawn: f.proceedsDrawn,
                hasRepaymentSubmission: f.hasRepaymentSubmission
            });
    }

    function getFacilityHandles(
        uint256 facilityId
    ) external view returns (FacilityHandles memory) {
        Facility storage f = _getFacility(facilityId);
        return
            FacilityHandles({
                targetPrincipal: f.targetPrincipal,
                maxRateBps: f.maxRateBps,
                tierAllocated: f.tierAllocated,
                totalRaised: f.totalRaised,
                totalInterestOwed: f.totalInterestOwed,
                totalRepaymentOwed: f.totalRepaymentOwed,
                repaidFlag: f.repaidFlag
            });
    }

    function getTicket(
        uint256 facilityId,
        uint8 ticketId
    ) external view returns (TicketView memory) {
        Facility storage f = _getFacility(facilityId);
        Ticket storage ticket = _getTicket(f, facilityId, ticketId);
        return
            TicketView({
                lender: ticket.lender,
                tierIndex: ticket.tierIndex,
                refundClaimed: ticket.refundClaimed
            });
    }

    function getTicketHandles(
        uint256 facilityId,
        uint8 ticketId
    ) external view returns (TicketHandles memory) {
        Facility storage f = _getFacility(facilityId);
        Ticket storage ticket = _getTicket(f, facilityId, ticketId);
        return
            TicketHandles({
                committed: ticket.committed,
                filled: ticket.filled,
                refunded: ticket.refunded,
                repaymentClaimed: ticket.repaymentClaimed
            });
    }

    function _getFacility(uint256 facilityId) private view returns (Facility storage f) {
        if (facilityId >= facilityCount) revert FacilityNotFound();
        return _facilities[facilityId];
    }

    function _getTicket(
        Facility storage f,
        uint256 facilityId,
        uint8 ticketId
    ) private view returns (Ticket storage ticket) {
        if (ticketId >= f.ticketCount) revert InvalidTicketId();
        return _tickets[facilityId][ticketId];
    }
}
