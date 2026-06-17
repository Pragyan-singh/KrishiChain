import { ethers } from "hardhat";
import { expect } from "chai";
import {
  CropToken,
  CropToken__factory,
  MockStablecoin,
  MockStablecoin__factory,
  Marketplace,
  Marketplace__factory,
} from "../typechain-types";

describe("Marketplace", function () {
  let deployer: any;
  let seller: any;
  let buyer: any;
  let feeCollector: any;

  let crop: CropToken;
  let musd: MockStablecoin;
  let market: Marketplace;

  beforeEach(async () => {
    [deployer, seller, buyer, feeCollector] = await ethers.getSigners();

    const cropFactory = (await ethers.getContractFactory("CropToken")) as unknown as CropToken__factory;
    crop = await cropFactory.connect(deployer).deploy();
    await crop.waitForDeployment();

    const musdFactory = (await ethers.getContractFactory("MockStablecoin")) as unknown as MockStablecoin__factory;
    musd = await musdFactory.connect(deployer).deploy();
    await musd.waitForDeployment();

    const marketFactory = (await ethers.getContractFactory("Marketplace")) as unknown as Marketplace__factory;
    market = await marketFactory.connect(deployer).deploy(await musd.getAddress(), 250n, await feeCollector.getAddress());
    await market.waitForDeployment();
  });

  it("rejects fee above 100% on deployment", async () => {
    const marketFactory = (await ethers.getContractFactory("Marketplace")) as unknown as Marketplace__factory;
    await expect(
      marketFactory.connect(deployer).deploy(await musd.getAddress(), 10_001n, await feeCollector.getAddress())
    ).to.be.revertedWith("fee too high");
  });

  it("rejects fee above 100% in setFee", async () => {
    await expect(
      market.connect(deployer).setFee(10_001n, await feeCollector.getAddress())
    ).to.be.revertedWith("fee too high");
  });

  it("lists and buys with fees", async () => {
    // Mint to seller and list
    await crop.mintForFarmer(await seller.getAddress(), "ipfs://batch", 200n, 1700000000n);
    const tokenId = 1n;
    await crop.connect(seller).approve(await market.getAddress(), tokenId);
    await market.connect(seller).list(await crop.getAddress(), tokenId, 1_000_000n);

    // Buyer gets funds and approves marketplace
    await musd.mint(await buyer.getAddress(), 1_030_000n); // price + fee
    await musd.connect(buyer).approve(await market.getAddress(), 1_030_000n);
    await market.connect(buyer).buy(1n);

    // Owner transferred
    expect(await crop.ownerOf(tokenId)).to.eq(await buyer.getAddress());

    // Verify feeCollector got fee (if marketplace stores fees in musd)
    const fee = (1_000_000n * 250n) / 10_000n;
    // If marketplace auto-transfers fee to feeCollector, check balance or stored value:
    // Example: if feeCollector balance increments on musd, use musd.balanceOf(feeCollector)
    // We'll check musd balance if that is the contract behaviour:
    expect(await musd.balanceOf(await feeCollector.getAddress())).to.be.gte(fee);
  });

  it("seller can cancel before purchase", async () => {
    await crop.mintForFarmer(await seller.getAddress(), "ipfs://batch", 200n, 1700000000n);
    const tokenId = 1n;
    await crop.connect(seller).approve(await market.getAddress(), tokenId);
    await market.connect(seller).list(await crop.getAddress(), tokenId, 1_000_000n);

    // Seller cancels
    await market.connect(seller).cancel(1n);

    // NFT should still be owned by seller
    expect(await crop.ownerOf(tokenId)).to.eq(await seller.getAddress());
  });
});
