import { ethers } from "hardhat";
import { expect } from "chai";
import type { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import {
  CropToken,
  CropToken__factory,
  MockStablecoin,
  MockStablecoin__factory,
  Marketplace,
  Marketplace__factory,
  LoanPool,
  LoanPool__factory,
} from "../typechain-types";

describe("Flow", function () {
  it("mint -> list -> buy -> loan -> repay", async () => {
    const [deployer, farmer, buyer, lender, feeCollector] = (await ethers.getSigners()) as SignerWithAddress[];

    const cropFactory = (await ethers.getContractFactory("CropToken")) as unknown as CropToken__factory;
    const crop = await cropFactory.connect(deployer).deploy();
    await crop.waitForDeployment();

    const musdFactory = (await ethers.getContractFactory("MockStablecoin")) as unknown as MockStablecoin__factory;
    const musd = await musdFactory.connect(deployer).deploy();
    await musd.waitForDeployment();

    const marketFactory = (await ethers.getContractFactory("Marketplace")) as unknown as Marketplace__factory;
    const market = await marketFactory
      .connect(deployer)
      .deploy(await musd.getAddress(), 200n, await feeCollector.getAddress());
    await market.waitForDeployment();

    const poolFactory = (await ethers.getContractFactory("LoanPool")) as unknown as LoanPool__factory;
    const pool = await poolFactory.connect(deployer).deploy(await musd.getAddress());
    await pool.waitForDeployment();

    // mint the NFT to farmer
    await crop.mintForFarmer(await farmer.getAddress(), "ipfs://batch", 500n, 1700000000n);
    const tokenId = 1n;

    // Approve and list
    await crop.connect(farmer).approve(await market.getAddress(), tokenId);
    await market.connect(farmer).list(await crop.getAddress(), tokenId, 1_000_000n);

    // Buyer funding & buy
    await musd.mint(await buyer.getAddress(), 1_020_000n);
    await musd.connect(buyer).approve(await market.getAddress(), 1_020_000n);
    await market.connect(buyer).buy(tokenId);
    expect(await crop.ownerOf(tokenId)).to.eq(await buyer.getAddress());

    // Approve loan pool
    await crop.connect(buyer).approve(await pool.getAddress(), tokenId);
    await musd.mint(await lender.getAddress(), 2_000_000n);
    await musd.connect(lender).approve(await pool.getAddress(), 2_000_000n);

    // Request a loan
    const block = await ethers.provider.getBlock("latest");
    if (!block) throw new Error("Failed to fetch latest block"); // keep this one if you want defensive check
    const now = BigInt(block.timestamp);

    await pool.connect(buyer).requestLoan(
      await crop.getAddress(),
      tokenId,
      await lender.getAddress(),
      1_000_000n,
      1000n,
      now + 3600n
    );

    // Repay
    const repayAmount = 1_000_000n + (1_000_000n * 1000n) / 10_000n;
    await musd.mint(await buyer.getAddress(), repayAmount);
    await musd.connect(buyer).approve(await pool.getAddress(), repayAmount);
    await pool.connect(buyer).repay(1n);

    expect(await crop.ownerOf(tokenId)).to.eq(await buyer.getAddress());
  });
});
