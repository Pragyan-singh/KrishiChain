// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IPriceOracle {
	function getPrice(bytes32 assetKey) external view returns (uint256 price, uint256 updatedAt);
}
