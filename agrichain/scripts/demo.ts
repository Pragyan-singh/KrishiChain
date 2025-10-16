// scripts/demo.ts
import { ethers } from "hardhat";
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

async function main() {
  const [deployer, farmer, buyer, lender, feeCollector] = (await ethers.getSigners()) as SignerWithAddress[];
  console.log("Deployer:", await deployer.getAddress());

  // Deploy contracts (typed factories & contracts)
  const cropFactory = (await ethers.getContractFactory("CropToken")) as unknown as CropToken__factory;
  const crop: CropToken = await cropFactory.connect(deployer).deploy();
  await crop.waitForDeployment();
  const cropAddr = await crop.getAddress();
  console.log("CropToken:", cropAddr);

  const musdFactory = (await ethers.getContractFactory("MockStablecoin")) as unknown as MockStablecoin__factory;
  const musd: MockStablecoin = await musdFactory.connect(deployer).deploy();
  await musd.waitForDeployment();
  const musdAddr = await musd.getAddress();
  console.log("MockStablecoin:", musdAddr);

  const marketFactory = (await ethers.getContractFactory("Marketplace")) as unknown as Marketplace__factory;
  const market: Marketplace = await marketFactory
    .connect(deployer)
    .deploy(musdAddr, 200n, await feeCollector.getAddress());
  await market.waitForDeployment();
  const marketAddr = await market.getAddress();
  console.log("Marketplace:", marketAddr);

  const poolFactory = (await ethers.getContractFactory("LoanPool")) as unknown as LoanPool__factory;
  const pool: LoanPool = await poolFactory.connect(deployer).deploy(musdAddr);
  await pool.waitForDeployment();
  const poolAddr = await pool.getAddress();
  console.log("LoanPool:", poolAddr);

  // 1) Mint NFT to farmer
  await crop.mintForFarmer(await farmer.getAddress(), "ipfs://batch-demo", 500n, 1700000000n);
  const tokenId = 1n;
  console.log("Minted tokenId:", tokenId.toString(), "to", await farmer.getAddress());

  // 2) Farmer lists NFT on marketplace
  await crop.connect(farmer).approve(await market.getAddress(), tokenId);
  await market.connect(farmer).list(await crop.getAddress(), tokenId, 1_000_000n);
  console.log("Listed token", tokenId.toString(), "for 1,000,000 mUSD");

  // 3) Buyer mints stablecoin and buys the listing
  await musd.mint(await buyer.getAddress(), 1_020_000n);
  await musd.connect(buyer).approve(await market.getAddress(), 1_020_000n);
  await market.connect(buyer).buy(tokenId);
  console.log("Buyer purchased token. New owner:", await crop.ownerOf(tokenId));

  // 4) Buyer requests loan with NFT as collateral
  await crop.connect(buyer).approve(await pool.getAddress(), tokenId);
  await musd.mint(await lender.getAddress(), 2_000_000n);
  await musd.connect(lender).approve(await pool.getAddress(), 2_000_000n);

  const block = await ethers.provider.getBlock("latest");
  if (!block) throw new Error("No latest block");
  const now = BigInt(block.timestamp);

  await pool
    .connect(buyer)
    .requestLoan(await crop.getAddress(), tokenId, await lender.getAddress(), 1_000_000n, 1000n, now + 3600n);
  console.log("Loan requested. Pool holds NFT:", await crop.ownerOf(tokenId));

  // 5) Buyer repays loan
  const repayAmount = 1_000_000n + (1_000_000n * 1000n) / 10_000n; // 10%
  await musd.mint(await buyer.getAddress(), repayAmount);
  await musd.connect(buyer).approve(await pool.getAddress(), repayAmount);
  await pool.connect(buyer).repay(1n);
  console.log("Loan repaid. NFT returned to:", await crop.ownerOf(tokenId));

  console.log("\nDemo completed successfully.");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
