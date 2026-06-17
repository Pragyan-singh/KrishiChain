import { ethers } from "hardhat";
import fs from "fs";
import path from "path";

async function main() {
  const [deployer, feeCollector] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();

  console.log("--------------------------------------------------");
  console.log("Deploying contracts with:", await deployer.getAddress());
  console.log("Network:", network.name || "local", "(", network.chainId, ")");
  console.log("--------------------------------------------------\n");

  // -------------------------------
  // Deploy CropToken (ERC-721)
  // -------------------------------
  const CropToken = await ethers.getContractFactory("CropToken");
  const crop = await CropToken.deploy();
  await crop.waitForDeployment();
  const cropAddr = await crop.getAddress();
  console.log("✅ CropToken deployed at:", cropAddr);

  // -------------------------------
  // Deploy MockStablecoin (ERC-20)
  // -------------------------------
  const MockStablecoin = await ethers.getContractFactory("MockStablecoin");
  const musd = await MockStablecoin.deploy();
  await musd.waitForDeployment();
  const musdAddr = await musd.getAddress();
  console.log("✅ MockStablecoin deployed at:", musdAddr);

  // -------------------------------
  // Deploy Marketplace
  // -------------------------------
  const feeBps = 200n; // 2.00%
  const Marketplace = await ethers.getContractFactory("Marketplace");
  const market = await Marketplace.deploy(musdAddr, feeBps, await feeCollector.getAddress());
  await market.waitForDeployment();
  const marketAddr = await market.getAddress();
  console.log("✅ Marketplace deployed at:", marketAddr);

  // -------------------------------
  // Deploy LoanPool
  // -------------------------------
  const LoanPool = await ethers.getContractFactory("LoanPool");
  const pool = await LoanPool.deploy(musdAddr);
  await pool.waitForDeployment();
  const poolAddr = await pool.getAddress();
  console.log("✅ LoanPool deployed at:", poolAddr);

  // -------------------------------
  // Grant MINTER_ROLE to Marketplace
  // -------------------------------
  const grantTx = await crop.grantMinterRole(marketAddr);
  await grantTx.wait();
  console.log("✅ Granted MINTER_ROLE to Marketplace");

  // -------------------------------
  // Prepare addresses output JSON
  // -------------------------------
  const addresses = {
    chainId: network.chainId.toString(),
    crop: cropAddr,
    stablecoin: musdAddr,
    marketplace: marketAddr,
    loanPool: poolAddr,
  };

  // Define output folder inside frontend project
  const outDir = path.resolve(__dirname, "../../agrichain_frontend/public");
  fs.mkdirSync(outDir, { recursive: true });

  // Define output filename by chainId
  const outFile =
    network.chainId === 31337n
      ? "addresses.localhost.json"
      : `addresses.${network.chainId}.json`;

  const outPath = path.join(outDir, outFile);
  fs.writeFileSync(outPath, JSON.stringify(addresses, null, 2), "utf-8");

  console.log("\n📁 Wrote deployment addresses to:");
  console.log("   ", outPath);
  console.log("\n✅ Deployment complete.");
}

main().catch((e) => {
  console.error("❌ Deployment failed:", e);
  process.exitCode = 1;
});
