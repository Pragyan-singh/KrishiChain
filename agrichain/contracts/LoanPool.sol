// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";

contract LoanPool is ReentrancyGuard, Ownable, IERC721Receiver {
	struct Loan {
		address borrower;
		address lender;
		address nft;
		uint256 tokenId;
		uint256 principal;
		uint256 interestBps; // simple interest
		uint256 dueTs;
		bool active;
		bool repaid;
	}

	IERC20 public immutable stablecoin;
	uint256 private _nextLoanId;
	mapping(uint256 => Loan) public loans;

	event LoanRequested(uint256 indexed loanId, address indexed borrower, address indexed lender, uint256 tokenId, uint256 principal, uint256 interestBps, uint256 dueTs);
	event Repaid(uint256 indexed loanId, uint256 repayAmount);
	event CollateralClaimed(uint256 indexed loanId);

	constructor(IERC20 stablecoin_) {
		require(address(stablecoin_) != address(0), "stablecoin");
		stablecoin = stablecoin_;
	}

	function onERC721Received(address, address, uint256, bytes calldata) external pure override returns (bytes4) {
		return IERC721Receiver.onERC721Received.selector;
	}

	function requestLoan(
		address nft,
		uint256 tokenId,
		address lender,
		uint256 principal,
		uint256 interestBps,
		uint256 dueTs
	) external nonReentrant returns (uint256 loanId) {
		require(principal > 0, "principal");
		require(interestBps <= 50_000, "interest too high");
		require(dueTs > block.timestamp, "due in past");
		require(lender != address(0), "lender");

		IERC721(nft).safeTransferFrom(msg.sender, address(this), tokenId);

		loanId = ++_nextLoanId;
		loans[loanId] = Loan({
			borrower: msg.sender,
			lender: lender,
			nft: nft,
			tokenId: tokenId,
			principal: principal,
			interestBps: interestBps,
			dueTs: dueTs,
			active: true,
			repaid: false
		});

		require(stablecoin.transferFrom(lender, msg.sender, principal), "fund fail");

		emit LoanRequested(loanId, msg.sender, lender, tokenId, principal, interestBps, dueTs);
	}

	function repay(uint256 loanId) external nonReentrant {
		Loan storage ln = loans[loanId];
		require(ln.active && !ln.repaid, "inactive");
		require(msg.sender == ln.borrower, "not borrower");

		uint256 interest = (ln.principal * ln.interestBps) / 10_000;
		uint256 repayAmount = ln.principal + interest;

		require(stablecoin.transferFrom(msg.sender, ln.lender, repayAmount), "repay fail");
		ln.repaid = true;
		ln.active = false;
		IERC721(ln.nft).safeTransferFrom(address(this), ln.borrower, ln.tokenId);
		emit Repaid(loanId, repayAmount);
	}

	function claimCollateral(uint256 loanId) external nonReentrant {
		Loan storage ln = loans[loanId];
		require(ln.active && !ln.repaid, "inactive");
		require(block.timestamp > ln.dueTs, "not due");
		require(msg.sender == ln.lender, "not lender");

		ln.active = false;
		IERC721(ln.nft).safeTransferFrom(address(this), ln.lender, ln.tokenId);
		emit CollateralClaimed(loanId);
	}
}
