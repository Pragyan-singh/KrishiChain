// SPDX-License-Identifier: MIT

pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract CropToken is ERC721URIStorage, ERC721Enumerable, AccessControl, Ownable {
	using Counters for Counters.Counter;

	bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

	struct BatchData {
		uint256 weightKg;
		uint256 harvestDate;
	}

	Counters.Counter private _tokenIdCounter;
	mapping(uint256 => BatchData) private _batchDataByTokenId;

	event Minted(uint256 indexed tokenId, address indexed farmer, string tokenURI, uint256 weightKg, uint256 harvestDate);

	constructor() ERC721("AgriChain Crop", "CROP") {
		_grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
		_grantRole(MINTER_ROLE, msg.sender);
	}
	
	// Grant MINTER_ROLE to marketplace contract
	function grantMinterRole(address marketplace) external onlyRole(DEFAULT_ADMIN_ROLE) {
		_grantRole(MINTER_ROLE, marketplace);
	}

	function mintForFarmer(
		address farmer,
		string memory tokenUri,
		uint256 weightKg,
		uint256 harvestDate
	) external onlyRole(MINTER_ROLE) returns (uint256 tokenId) {
		require(farmer != address(0), "Invalid farmer");
		require(bytes(tokenUri).length > 0, "Empty URI");
		require(weightKg > 0, "Invalid weight");

		_tokenIdCounter.increment();
		tokenId = _tokenIdCounter.current();
		_safeMint(farmer, tokenId);
		_setTokenURI(tokenId, tokenUri);
		_batchDataByTokenId[tokenId] = BatchData({weightKg: weightKg, harvestDate: harvestDate});

		emit Minted(tokenId, farmer, tokenUri, weightKg, harvestDate);
	}

	// Allow farmers to mint their own tokens
	function mintMyCrop(
		string memory tokenUri,
		uint256 weightKg,
		uint256 harvestDate
	) external returns (uint256 tokenId) {
		require(bytes(tokenUri).length > 0, "Empty URI");
		require(weightKg > 0, "Invalid weight");

		_tokenIdCounter.increment();
		tokenId = _tokenIdCounter.current();
		_safeMint(msg.sender, tokenId);
		_setTokenURI(tokenId, tokenUri);
		_batchDataByTokenId[tokenId] = BatchData({weightKg: weightKg, harvestDate: harvestDate});

		emit Minted(tokenId, msg.sender, tokenUri, weightKg, harvestDate);
	}

	function getBatchData(uint256 tokenId) external view returns (BatchData memory) {
		require(_exists(tokenId), "Nonexistent token");
		return _batchDataByTokenId[tokenId];
	}

	// TODO: KYC/role-based gating for minters beyond MINTER_ROLE (e.g., attestation registry)
	// TODO: Extension point for fractionalization (ERC-1155 shares) or yield-bearing wrappers

	// Required overrides for multiple inheritance
	function _beforeTokenTransfer(
		address from,
		address to,
		uint256 tokenId,
		uint256 batchSize
	) internal override(ERC721, ERC721Enumerable) {
		super._beforeTokenTransfer(from, to, tokenId, batchSize);
	}

	function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage) {
		super._burn(tokenId);
	}

	function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
		return super.tokenURI(tokenId);
	}

	function supportsInterface(bytes4 interfaceId) public view override(ERC721URIStorage, ERC721Enumerable, AccessControl) returns (bool) {
		return super.supportsInterface(interfaceId);
	}
}
