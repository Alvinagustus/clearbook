export const CLEARBOOK_ABI = [
  {
    "inputs": [
      {
        "internalType": "contract IERC7984",
        "name": "settlementToken_",
        "type": "address"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [],
    "name": "AlreadyClaimed",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "BookClosed",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "BookFull",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "FacilityNotFound",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "GracePeriodNotElapsed",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidCloseTime",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidGracePeriod",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidState",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidTenor",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidTicketId",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidTierIndex",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidTierRates",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "NoTicketsSubmitted",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "bytes32",
        "name": "handle",
        "type": "bytes32"
      },
      {
        "internalType": "address",
        "name": "sender",
        "type": "address"
      }
    ],
    "name": "SenderNotAllowedToUseHandle",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "Unauthorized",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "ZamaProtocolUnsupported",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "ZeroAddress",
    "type": "error"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint8",
        "name": "ticketCount",
        "type": "uint8"
      }
    ],
    "name": "BookCleared",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "lender",
        "type": "address"
      }
    ],
    "name": "CancelledRefundClaimed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "auditor",
        "type": "address"
      }
    ],
    "name": "FacilityAuditAccessGranted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "caller",
        "type": "address"
      }
    ],
    "name": "FacilityCancelled",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "issuer",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "uint16[5]",
        "name": "tierRatesBps",
        "type": "uint16[5]"
      },
      {
        "indexed": false,
        "internalType": "uint16",
        "name": "tenorDays",
        "type": "uint16"
      },
      {
        "indexed": false,
        "internalType": "uint64",
        "name": "closeTime",
        "type": "uint64"
      },
      {
        "indexed": false,
        "internalType": "uint64",
        "name": "gracePeriod",
        "type": "uint64"
      }
    ],
    "name": "FacilityCreated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "issuer",
        "type": "address"
      }
    ],
    "name": "ProceedsDrawn",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "lender",
        "type": "address"
      }
    ],
    "name": "RefundClaimed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "lender",
        "type": "address"
      }
    ],
    "name": "RepaymentClaimed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "issuer",
        "type": "address"
      }
    ],
    "name": "RepaymentSubmitted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "auditor",
        "type": "address"
      }
    ],
    "name": "TicketAuditAccessGranted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "lender",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint8",
        "name": "tierIndex",
        "type": "uint8"
      }
    ],
    "name": "TicketSubmitted",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "COUPON_DENOMINATOR",
    "outputs": [
      {
        "internalType": "uint64",
        "name": "",
        "type": "uint64"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_FACILITY_PRINCIPAL",
    "outputs": [
      {
        "internalType": "uint64",
        "name": "",
        "type": "uint64"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_GRACE_PERIOD",
    "outputs": [
      {
        "internalType": "uint64",
        "name": "",
        "type": "uint64"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_RATE_BPS",
    "outputs": [
      {
        "internalType": "uint16",
        "name": "",
        "type": "uint16"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_TENOR_DAYS",
    "outputs": [
      {
        "internalType": "uint16",
        "name": "",
        "type": "uint16"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_TICKET",
    "outputs": [
      {
        "internalType": "uint64",
        "name": "",
        "type": "uint64"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_TICKETS",
    "outputs": [
      {
        "internalType": "uint8",
        "name": "",
        "type": "uint8"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MIN_GRACE_PERIOD",
    "outputs": [
      {
        "internalType": "uint64",
        "name": "",
        "type": "uint64"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "NUM_TIERS",
    "outputs": [
      {
        "internalType": "uint8",
        "name": "",
        "type": "uint8"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      }
    ],
    "name": "cancelFacility",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      }
    ],
    "name": "claimCancelledRefund",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      }
    ],
    "name": "claimRefund",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      }
    ],
    "name": "claimRepayment",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      }
    ],
    "name": "clearBook",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "confidentialProtocolId",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "internalType": "uint16[5]",
        "name": "tierRatesBps",
        "type": "uint16[5]"
      },
      {
        "internalType": "uint16",
        "name": "tenorDays",
        "type": "uint16"
      },
      {
        "internalType": "uint64",
        "name": "closeTime",
        "type": "uint64"
      },
      {
        "internalType": "uint64",
        "name": "gracePeriod",
        "type": "uint64"
      },
      {
        "internalType": "externalEuint64",
        "name": "encTargetPrincipal",
        "type": "bytes32"
      },
      {
        "internalType": "externalEuint16",
        "name": "encMaxRateBps",
        "type": "bytes32"
      },
      {
        "internalType": "bytes",
        "name": "inputProof",
        "type": "bytes"
      }
    ],
    "name": "createFacility",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      }
    ],
    "name": "drawProceeds",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "facilityCount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      }
    ],
    "name": "getFacility",
    "outputs": [
      {
        "components": [
          {
            "internalType": "address",
            "name": "issuer",
            "type": "address"
          },
          {
            "internalType": "string",
            "name": "name",
            "type": "string"
          },
          {
            "internalType": "uint16[5]",
            "name": "tierRatesBps",
            "type": "uint16[5]"
          },
          {
            "internalType": "uint16",
            "name": "tenorDays",
            "type": "uint16"
          },
          {
            "internalType": "uint64",
            "name": "closeTime",
            "type": "uint64"
          },
          {
            "internalType": "uint64",
            "name": "gracePeriod",
            "type": "uint64"
          },
          {
            "internalType": "enum ClearBook.FacilityState",
            "name": "state",
            "type": "uint8"
          },
          {
            "internalType": "uint8",
            "name": "ticketCount",
            "type": "uint8"
          },
          {
            "internalType": "bool",
            "name": "proceedsDrawn",
            "type": "bool"
          },
          {
            "internalType": "bool",
            "name": "hasRepaymentSubmission",
            "type": "bool"
          }
        ],
        "internalType": "struct ClearBook.FacilityView",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      }
    ],
    "name": "getFacilityHandles",
    "outputs": [
      {
        "components": [
          {
            "internalType": "euint64",
            "name": "targetPrincipal",
            "type": "bytes32"
          },
          {
            "internalType": "euint16",
            "name": "maxRateBps",
            "type": "bytes32"
          },
          {
            "internalType": "euint64[5]",
            "name": "tierAllocated",
            "type": "bytes32[5]"
          },
          {
            "internalType": "euint64",
            "name": "totalRaised",
            "type": "bytes32"
          },
          {
            "internalType": "euint64",
            "name": "totalInterestOwed",
            "type": "bytes32"
          },
          {
            "internalType": "euint64",
            "name": "totalRepaymentOwed",
            "type": "bytes32"
          },
          {
            "internalType": "ebool",
            "name": "repaidFlag",
            "type": "bytes32"
          }
        ],
        "internalType": "struct ClearBook.FacilityHandles",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      }
    ],
    "name": "getTicket",
    "outputs": [
      {
        "components": [
          {
            "internalType": "address",
            "name": "lender",
            "type": "address"
          },
          {
            "internalType": "uint8",
            "name": "tierIndex",
            "type": "uint8"
          },
          {
            "internalType": "bool",
            "name": "refundClaimed",
            "type": "bool"
          }
        ],
        "internalType": "struct ClearBook.TicketView",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      }
    ],
    "name": "getTicketHandles",
    "outputs": [
      {
        "components": [
          {
            "internalType": "euint64",
            "name": "committed",
            "type": "bytes32"
          },
          {
            "internalType": "euint64",
            "name": "filled",
            "type": "bytes32"
          },
          {
            "internalType": "euint64",
            "name": "refunded",
            "type": "bytes32"
          },
          {
            "internalType": "ebool",
            "name": "repaymentClaimed",
            "type": "bytes32"
          }
        ],
        "internalType": "struct ClearBook.TicketHandles",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "auditor",
        "type": "address"
      }
    ],
    "name": "grantFacilityAuditAccess",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      },
      {
        "internalType": "address",
        "name": "auditor",
        "type": "address"
      }
    ],
    "name": "grantTicketAuditAccess",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "internalType": "externalEuint64",
        "name": "encAmount",
        "type": "bytes32"
      },
      {
        "internalType": "bytes",
        "name": "inputProof",
        "type": "bytes"
      }
    ],
    "name": "repayFacility",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "settlementToken",
    "outputs": [
      {
        "internalType": "contract IERC7984",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "facilityId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "tierIndex",
        "type": "uint8"
      },
      {
        "internalType": "externalEuint64",
        "name": "encAmount",
        "type": "bytes32"
      },
      {
        "internalType": "bytes",
        "name": "inputProof",
        "type": "bytes"
      }
    ],
    "name": "submitTicket",
    "outputs": [
      {
        "internalType": "uint8",
        "name": "ticketId",
        "type": "uint8"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const;
