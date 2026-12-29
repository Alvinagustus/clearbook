// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/**
 * @title MockERC7984
 * @notice Local Hardhat fhEVM mock confidential settlement token matching BSC Testnet cUSDCMock (6 decimals).
 */
contract MockERC7984 is ERC7984, ZamaBscConfig {
    constructor(
        string memory name_,
        string memory symbol_
    ) ERC7984(name_, symbol_, "") {}

    function mint(address to, uint64 amount) external returns (euint64 minted) {
        return _mint(to, FHE.asEuint64(amount));
    }
}
