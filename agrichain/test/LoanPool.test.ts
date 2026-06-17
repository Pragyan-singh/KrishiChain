import { ethers } from "hardhat";
import { expect } from "chai";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  CropToken,
  CropToken__factory,
  MockStablecoin,
  MockStablecoin__factory,
  LoanPool,
  LoanPool__factory,
} from "../typechain-types";

describe("LoanPool", function () {
  let deployer: any;
  let borrower: any;
  let lender: any;
  let outsider: any;

  let crop: CropToken;
  let musd: MockStablecoin;
  let pool: LoanPool;

  beforeEach(async () => {
    [deployer, borrower, lender, outsider] = await ethers.getSigners();

    const cropFactory = (await ethers.getContractFactory("CropToken")) as unknown as CropToken__factory;
    crop = await cropFactory.connect(deployer).deploy();
    await crop.waitForDeployment();

    const musdFactory = (await ethers.getContractFactory("MockStablecoin")) as unknown as MockStablecoin__factory;
    musd = await musdFactory.connect(deployer).deploy();
    await musd.waitForDeployment();

    const poolFactory = (await ethers.getContractFactory("LoanPool")) as unknown as LoanPool__factory;
    pool = await poolFactory.connect(deployer).deploy(await musd.getAddress());
    await pool.waitForDeployment();
  });

  async function setupLoan(interestBps = 1000n, durationSecs = 3600n) {
    await crop.mintForFarmer(await borrower.getAddress(), "ipfs://batch-loan", 500n, 1_700_000_000n);
    const tokenId = 1n;
    await crop.connect(borrower).approve(await pool.getAddress(), tokenId);

    await musd.mint(await lender.getAddress(), 2_000_000n);
    await musd.connect(lender).approve(await pool.getAddress(), 2_000_000n);

    const block = await ethers.provider.getBlock("latest");
    if (!block) throw new Error("latest block unavailable");
    const dueTs = BigInt(block.timestamp) + durationSecs;

    await pool.connect(borrower).requestLoan(
      await crop.getAddress(),
      tokenId,
      await lender.getAddress(),
      1_000_000n,
      interestBps,
      dueTs
    );

    return { tokenId, dueTs };
  }

  it("locks collateral and transfers principal to borrower on requestLoan", async () => {
    const borrowerBalanceBefore = await musd.balanceOf(await borrower.getAddress());
    const { tokenId } = await setupLoan();
    const borrowerBalanceAfter = await musd.balanceOf(await borrower.getAddress());

    expect(await crop.ownerOf(tokenId)).to.eq(await pool.getAddress());
    expect(borrowerBalanceAfter - borrowerBalanceBefore).to.eq(1_000_000n);
  });

  it("repay returns collateral to borrower", async () => {
    const { tokenId } = await setupLoan();

    const repayAmount = 1_000_000n + (1_000_000n * 1000n) / 10_000n; // 10%
    await musd.mint(await borrower.getAddress(), repayAmount);
    await musd.connect(borrower).approve(await pool.getAddress(), repayAmount);
    await pool.connect(borrower).repay(1n);

    expect(await crop.ownerOf(tokenId)).to.eq(await borrower.getAddress());
  });

  it("only lender can claim collateral after due date", async () => {
    const { tokenId, dueTs } = await setupLoan();

    await time.increaseTo(Number(dueTs) + 1);

    await expect(pool.connect(outsider).claimCollateral(1n)).to.be.revertedWith("not lender");
    await pool.connect(lender).claimCollateral(1n);

    expect(await crop.ownerOf(tokenId)).to.eq(await lender.getAddress());
  });
});
