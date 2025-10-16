// src/wagmiClient.tsx
"use client";

import React from "react";
import { createConfig, http, WagmiProvider } from "wagmi";
import { mainnet, polygon, polygonMumbai, sepolia, localhost } from "wagmi/chains";
import { injected, walletConnect } from "@wagmi/connectors";
import type { Chain } from "viem/chains";

/**
 * WalletConnect Project ID (set in .env as VITE_WALLETCONNECT_PROJECT_ID)
 * If not set, WalletConnect connector is omitted and only injected (MetaMask) is available.
 */
const projectId = (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string) ?? "";

/**
 * Chains you want to support. Typed as a readonly tuple to satisfy wagmi's types.
 */
const chains = [localhost, polygonMumbai, polygon, mainnet, sepolia] as unknown as [Chain, ...Chain[]];

/**
 * Build connectors array conditionally (include walletConnect only when projectId present).
 */
const connectors = projectId
  ? [
      injected({ target: "metaMask" }),
      walletConnect({ projectId }), // requires a valid projectId
    ]
  : [injected({ target: "metaMask" })];

/**
 * Wagmi config using http transports per chain.
 * For production, replace http() with provider-specific transports (Alchemy/Infura/QuickNode).
 */
export const wagmiConfig = createConfig({
  chains,
  connectors,
  transports: {
    [mainnet.id]: http(),
    [polygon.id]: http(),
    [polygonMumbai.id]: http(),
    [sepolia.id]: http(),
    [localhost.id]: http(),
  },
});

/**
 * Provider wrapper for your app. Wrap your root with <WagmiClientProvider>.
 */
export function WagmiClientProvider({ children }: { children: React.ReactNode }) {
  if (!projectId) {
    // not an error — WalletConnect simply won't be available until you set projectId
    // keep this message minimal so you remember to set it for mobile support
    // eslint-disable-next-line no-console
    console.info("VITE_WALLETCONNECT_PROJECT_ID not set — WalletConnect disabled.");
  }

  return <WagmiProvider config={wagmiConfig}>{children}</WagmiProvider>;
}
