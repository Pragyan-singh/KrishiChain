// src/abi/index.ts
import { ethers } from "ethers";
import CropTokenJson from "./CropToken.json";

export const CropToken_ABI = CropTokenJson.abi;

const contractAddress = import.meta.env.VITE_CROPTOKEN_ADDRESS;
if (!contractAddress) {
  throw new Error("Missing VITE_CROPTOKEN_ADDRESS in .env");
}

const provider = new ethers.BrowserProvider(window.ethereum);
const contract = new ethers.Contract(contractAddress, CropToken_ABI, provider);

export default contract;
