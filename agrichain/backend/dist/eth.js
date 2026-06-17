"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.provider = void 0;
exports.loadContracts = loadContracts;
const ethers_1 = require("ethers");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const config_1 = require("./config");
const ethers_2 = require("ethers");
const provider = new ethers_1.JsonRpcProvider(config_1.RPC_URL);
exports.provider = provider;
function loadABI(contractName) {
    const artifactPath = path_1.default.resolve(__dirname, "../../artifacts/contracts", `${contractName}.sol`, `${contractName}.json`);
    const raw = fs_1.default.readFileSync(artifactPath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed.abi;
}
function loadAddresses() {
    const raw = fs_1.default.readFileSync(path_1.default.resolve(__dirname, "../", config_1.CONTRACTS_JSON_PATH), 'utf8');
    return JSON.parse(raw);
}
function loadContracts(signerOrProvider = provider) {
    const addresses = loadAddresses();
    const CropTokenABI = loadABI('CropToken');
    const MarketplaceABI = loadABI('Marketplace');
    const LoanPoolABI = loadABI('LoanPool');
    const MockStablecoinABI = loadABI('MockStablecoin');
    const crop = new ethers_2.Contract(addresses.CropToken, CropTokenABI, signerOrProvider);
    const market = new ethers_2.Contract(addresses.Marketplace, MarketplaceABI, signerOrProvider);
    const loan = new ethers_2.Contract(addresses.LoanPool, LoanPoolABI, signerOrProvider);
    const stable = new ethers_2.Contract(addresses.MockStablecoin, MockStablecoinABI, signerOrProvider);
    return {
        CropToken: crop,
        Marketplace: market,
        LoanPool: loan,
        MockStablecoin: stable
    };
}
