import { ethers } from "hardhat";

async function main() {
  const [deployer, feeCollector] = await ethers.getSigners();
  console.log("Deployer:", await deployer.getAddress());

  // Deploy CropToken (ERC-721)
  const crop = await (await ethers.getContractFactory("CropToken")).deploy();
  await crop.waitForDeployment();
  const cropAddr = await crop.getAddress();
  console.log("CropToken:", cropAddr);

  // Deploy MockStablecoin (ERC-20, 6 decimals)
  const musd = await (await ethers.getContractFactory("MockStablecoin")).deploy();
  await musd.waitForDeployment();
  const musdAddr = await musd.getAddress();
  console.log("MockStablecoin:", musdAddr);

  // Deploy Marketplace (fee 200 = 2.00%)
  const feeBps = 200n;
  const market = await (await ethers.getContractFactory("Marketplace")).deploy(
    musdAddr,
    feeBps,
    await feeCollector.getAddress()
  );
  await market.waitForDeployment();
  const marketAddr = await market.getAddress();
  console.log("Marketplace:", marketAddr);

  // Deploy LoanPool
  const pool = await (await ethers.getContractFactory("LoanPool")).deploy(musdAddr);
  await pool.waitForDeployment();
  const poolAddr = await pool.getAddress();
  console.log("LoanPool:", poolAddr);

  console.log("\nAddresses JSON:");
  console.log(
    JSON.stringify(
      { crop: cropAddr, stablecoin: musdAddr, marketplace: marketAddr, loanPool: poolAddr },
      null,
      2
    )
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});