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
  let deployer: SignerWithAddress;
  let farmer: SignerWithAddress;
  let buyer: SignerWithAddress;
  let lender: SignerWithAddress;
  let feeCollector: SignerWithAddress;

  let crop: CropToken;
  let musd: MockStablecoin;
  let market: Marketplace;
  let pool: LoanPool;

  beforeEach(async () => {
    [deployer, farmer, buyer, lender, feeCollector] = (await ethers.getSigners()) as SignerWithAddress[];

    const cropFactory = (await ethers.getContractFactory("CropToken")) as unknown as CropToken__factory;
    crop = await cropFactory.connect(deployer).deploy();
    await crop.waitForDeployment();

    const musdFactory = (await ethers.getContractFactory("MockStablecoin")) as unknown as MockStablecoin__factory;
    musd = await musdFactory.connect(deployer).deploy();
    await musd.waitForDeployment();

    const marketFactory = (await ethers.getContractFactory("Marketplace")) as unknown as Marketplace__factory;
    market = await marketFactory.connect(deployer).deploy(await musd.getAddress(), 200n, await feeCollector.getAddress());
    await market.waitForDeployment();

    const poolFactory = (await ethers.getContractFactory("LoanPool")) as unknown as LoanPool__factory;
    pool = await poolFactory.connect(deployer).deploy(await musd.getAddress());
    await pool.waitForDeployment();
  });

  // ... your tests ...
});
