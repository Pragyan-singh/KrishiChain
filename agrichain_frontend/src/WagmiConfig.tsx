// src/WagmiConfig.tsx
import React from "react";
import { WagmiConfig, createConfig, injected } from "wagmi";
import { createPublicClient, http } from "viem";
import { localhost, hardhat, sepolia, Chain } from "wagmi/chains";

// ENV
const RPC_URL = (import.meta.env.VITE_RPC_URL as string) || "http://127.0.0.1:8545";

/**
 * createConfig expects `chains` as a readonly tuple with at least one Chain.
 */
const chains: readonly [Chain, ...Chain[]] = [localhost, hardhat, sepolia];

/* Export a viem publicClient for direct viem usage if needed */
export const publicClient = createPublicClient({
  chain: chains[0],
  transport: http(RPC_URL),
});

/**
 * Create wagmi config.
 * - include chains tuple
 * - pass client (publicClient) cast to any to satisfy typings differences
 * - create connectors with only the supported params for this wagmi version
 */
export const config = createConfig({
  chains,
  client: publicClient as any,
  connectors: [
    // Injected covers MetaMask and other browser-injected wallets without bundling MetaMask SDK.
    injected(),
  ],
});

/* Provider wrapper */
export const WagmiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <WagmiConfig config={config}>{children}</WagmiConfig>;
};
