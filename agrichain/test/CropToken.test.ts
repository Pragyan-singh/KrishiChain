import { ethers } from "hardhat";
import { expect } from "chai";
import {
  CropToken,
  CropToken__factory,
} from "../typechain-types";

describe("CropToken", function () {
  let deployer: any;
  let farmer: any;
  let operator: any;
  let crop: CropToken;

  beforeEach(async () => {
    [deployer, farmer, operator] = await ethers.getSigners();
    const cropFactory = (await ethers.getContractFactory("CropToken")) as unknown as CropToken__factory;
    crop = await cropFactory.connect(deployer).deploy();
    await crop.waitForDeployment();
  });

  it("allows farmer self-mint via mintMyCrop", async () => {
    await crop.connect(farmer).mintMyCrop("ipfs://metadata-1", 500n, 1_700_000_000n);
    expect(await crop.ownerOf(1n)).to.eq(await farmer.getAddress());
  });

  it("rejects empty token URI", async () => {
    await expect(
      crop.connect(farmer).mintMyCrop("", 500n, 1_700_000_000n)
    ).to.be.revertedWith("Empty URI");
  });

  it("grants minter role and allows role-based mintForFarmer", async () => {
    await crop.grantMinterRole(await operator.getAddress());
    await crop.connect(operator).mintForFarmer(await farmer.getAddress(), "ipfs://metadata-2", 750n, 1_700_000_010n);
    expect(await crop.ownerOf(1n)).to.eq(await farmer.getAddress());
  });

  it("blocks mintForFarmer for non-minter", async () => {
    await expect(
      crop.connect(farmer).mintForFarmer(await farmer.getAddress(), "ipfs://metadata-3", 600n, 1_700_000_020n)
    ).to.be.reverted;
  });
});
