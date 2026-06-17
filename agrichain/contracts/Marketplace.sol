// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import "./CropToken.sol";

contract Marketplace is ReentrancyGuard, Pausable, Ownable, IERC721Receiver {
	uint256 public constant MAX_FEE_BPS = 10_000;

	struct Listing {
		address seller;
		address nft;
		uint256 tokenId;
		uint256 price; // in stablecoin smallest units
		bool active;
	}

	IERC20 public immutable stablecoin;
	uint256 public feeBps; // fee in basis points
	address public feeCollector;
	uint256 private _nextListingId;
	mapping(uint256 => Listing) public listings;

	event Listed(uint256 indexed listingId, address indexed seller, address indexed nft, uint256 tokenId, uint256 price);
	event Cancelled(uint256 indexed listingId);
	event Purchased(uint256 indexed listingId, address indexed buyer, uint256 price, uint256 fee);
	event FeeUpdated(uint256 feeBps, address feeCollector);

	constructor(IERC20 stablecoin_, uint256 feeBps_, address feeCollector_) {
		require(address(stablecoin_) != address(0), "stablecoin");
		require(feeCollector_ != address(0), "collector");
		require(feeBps_ <= MAX_FEE_BPS, "fee too high");
		stablecoin = stablecoin_;
		feeBps = feeBps_;
		feeCollector = feeCollector_;
	}

	function onERC721Received(address, address, uint256, bytes calldata) external pure override returns (bytes4) {
		return IERC721Receiver.onERC721Received.selector;
	}

	function setFee(uint256 feeBps_, address feeCollector_) external onlyOwner {
		require(feeCollector_ != address(0), "collector");
		require(feeBps_ <= MAX_FEE_BPS, "fee too high");
		feeBps = feeBps_;
		feeCollector = feeCollector_;
		emit FeeUpdated(feeBps_, feeCollector_);
	}

	function pause() external onlyOwner { _pause(); }
	function unpause() external onlyOwner { _unpause(); }

	function list(address nft, uint256 tokenId, uint256 price) external whenNotPaused nonReentrant returns (uint256 listingId) {
		require(price > 0, "price");
		IERC721(nft).safeTransferFrom(msg.sender, address(this), tokenId);
		listingId = ++_nextListingId;
		listings[listingId] = Listing({
			seller: msg.sender,
			nft: nft,
			tokenId: tokenId,
			price: price,
			active: true
		});
		emit Listed(listingId, msg.sender, nft, tokenId, price);
	}

	function cancel(uint256 listingId) external nonReentrant {
		Listing storage l = listings[listingId];
		require(l.active, "inactive");
		require(l.seller == msg.sender, "not seller");
		l.active = false;
		IERC721(l.nft).safeTransferFrom(address(this), l.seller, l.tokenId);
		emit Cancelled(listingId);
	}

	function buy(uint256 listingId) external whenNotPaused nonReentrant {
		Listing storage l = listings[listingId];
		require(l.active, "inactive");
		l.active = false;

		uint256 fee = (l.price * feeBps) / 10_000;
		uint256 sellerAmount = l.price - fee;

		require(stablecoin.transferFrom(msg.sender, l.seller, sellerAmount), "pay seller");
		if (fee > 0) {
			require(stablecoin.transferFrom(msg.sender, feeCollector, fee), "pay fee");
		}

		IERC721(l.nft).safeTransferFrom(address(this), msg.sender, l.tokenId);
		emit Purchased(listingId, msg.sender, l.price, fee);
	}
}
