// src/contracts.ts
import CropTokenABI from "./abi/CropToken.json";
import LoanPoolABI from "./abi/LoanPool.json";
import MarketplaceABI from "./abi/Marketplace.json";

export const CONTRACTS = {
  cropToken: {
    address: (import.meta.env.VITE_CROP_TOKEN_ADDRESS as string) || "",
    abi: CropTokenABI as any,
  },
  loanPool: {
    address: (import.meta.env.VITE_LOAN_POOL_ADDRESS as string) || "",
    abi: LoanPoolABI as any,
  },
  marketplace: {
    address: (import.meta.env.VITE_MARKETPLACE_ADDRESS as string) || "",
    abi: MarketplaceABI as any,
  },
};
