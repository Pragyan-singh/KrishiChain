import { JsonRpcProvider } from 'ethers';
import fs from 'fs';
import path from 'path';
import { RPC_URL, CONTRACTS_JSON_PATH } from './config';
import { Interface, Contract } from 'ethers';

const provider = new JsonRpcProvider(RPC_URL);

type ContractsMap = {
  CropToken: Contract;
  Marketplace: Contract;
  LoanPool: Contract;
  MockStablecoin: Contract;
};

function loadABI(contractName: string) {
  const artifactPath = path.resolve(__dirname, "../../artifacts/contracts", `${contractName}.sol`, `${contractName}.json`);
  const raw = fs.readFileSync(artifactPath, 'utf8');
  const parsed = JSON.parse(raw);
  return parsed.abi;
}

function loadAddresses() {
  const raw = fs.readFileSync(path.resolve(__dirname, "../", CONTRACTS_JSON_PATH), 'utf8');
  return JSON.parse(raw);
}

export function loadContracts(signerOrProvider = provider): ContractsMap {
  const addresses = loadAddresses();
  const CropTokenABI = loadABI('CropToken');
  const MarketplaceABI = loadABI('Marketplace');
  const LoanPoolABI = loadABI('LoanPool');
  const MockStablecoinABI = loadABI('MockStablecoin');

  const crop = new Contract(addresses.CropToken, CropTokenABI, signerOrProvider);
  const market = new Contract(addresses.Marketplace, MarketplaceABI, signerOrProvider);
  const loan = new Contract(addresses.LoanPool, LoanPoolABI, signerOrProvider);
  const stable = new Contract(addresses.MockStablecoin, MockStablecoinABI, signerOrProvider);

  return {
    CropToken: crop,
    Marketplace: market,
    LoanPool: loan,
    MockStablecoin: stable
  };
}

export { provider };
