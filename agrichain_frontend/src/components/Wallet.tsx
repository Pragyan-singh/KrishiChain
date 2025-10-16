// components/Wallet.tsx
import React, { useMemo } from "react";
import {
  useAccount,
  useConnect,
  useDisconnect,
  useChainId,
  useSwitchChain,
} from "wagmi";
import { injected } from "@wagmi/connectors";
import { ethers } from "ethers";

const desiredChainId = 80001; // Polygon Mumbai (change as needed)

export default function Wallet() {
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const disconnect = useDisconnect().disconnect;
  const chainId = useChainId();
  const { chains, error: switchError, switchChain } = useSwitchChain();
  const [switching, setSwitching] = React.useState(false);
  const [balanceError, setBalanceError] = React.useState<string | null>(null);

  // Short address display
  const short = useMemo(() => {
    if (!address) return "";
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }, [address]);

  const onConnectMetamask = async () => {
    try {
      await connect({ connector: injected() });
    } catch (err: any) {
      console.error("connect error", err);
    }
  };

  const handleSwitchNetwork = async (id: number) => {
    if (!switchChain) {
      console.warn("switchChain not available");
      return;
    }
    setSwitching(true);
    try {
      await switchChain({ chainId: id });
    } catch (err: any) {
      console.error("switch chain error", err);
    } finally {
      setSwitching(false);
    }
  };

  const currentChain = chains?.find((c) => c.id === chainId);

  const onWrongNetwork = typeof chainId === "number" && chainId !== desiredChainId;

  return (
    <div style={{ border: "1px solid #eee", padding: 12, borderRadius: 8, maxWidth: 520 }}>
      {!isConnected ? (
        <>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={onConnectMetamask} aria-label="Connect with MetaMask">
              Connect MetaMask
            </button>
            <button
              type="button"
              onClick={() =>
                // If you initialized Web3Modal elsewhere this will open it.
                // This is optional — keep only if you have web3modal initialized globally.
                (window as any)?.web3modal?.open?.()
              }
              aria-label="Open wallet modal"
            >
              Connect Wallet (Modal)
            </button>
          </div>
        </>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div>
              <strong>Address:</strong> {short}
            </div>
            <div>
              <strong>Chain:</strong> {currentChain?.name ?? `Chain ${chainId ?? "unknown"}`} ({chainId ?? "?"})
            </div>
            <div>
              <button type="button" onClick={() => disconnect?.()} aria-label="Disconnect wallet" disabled={switching}>
                Disconnect
              </button>
            </div>
          </div>

          {/* Network check + switch */}
          {onWrongNetwork && (
            <div style={{ marginTop: 12, color: "orange" }}>
              You are on the wrong network. Please switch to {chainsDisplayName(desiredChainId)}.
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => handleSwitchNetwork(desiredChainId)}
                  disabled={switching}
                  aria-label={`Switch to ${chainsDisplayName(desiredChainId)}`}
                >
                  {switching ? "Switching..." : `Switch to ${chainsDisplayName(desiredChainId)}`}
                </button>

                {switchError && (
                  <div style={{ color: "red", marginTop: 8 }}>
                    Switch error: {String((switchError as any)?.message ?? switchError)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Example: Show ETH/matic balance */}
          <BalanceDisplay
            address={address}
            onError={(msg) => {
              setBalanceError(msg);
            }}
          />
          {balanceError && (
            <div style={{ color: "red", marginTop: 8 }}>
              Balance error: {balanceError}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// small helper to get name
function chainsDisplayName(chainId: number) {
  switch (chainId) {
    case 80001:
      return "Polygon Mumbai";
    case 137:
      return "Polygon Mainnet";
    case 1:
      return "Ethereum Mainnet";
    case 31337:
    case 1337:
      return "Localhost (Hardhat)";
    default:
      return `Chain ${chainId}`;
  }
}

function BalanceDisplay({
  address,
  onError,
}: {
  address?: string;
  onError?: (msg: string) => void;
}) {
  const [balance, setBalance] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!address) {
      setBalance(null);
      return;
    }
    let mounted = true;

    (async () => {
      try {
        // ethers v6: BrowserProvider reads window.ethereum
        const ethWindow = (window as any).ethereum;
        if (!ethWindow) {
          onError?.("No injected provider found (window.ethereum).");
          return;
        }
        const provider = new ethers.BrowserProvider(ethWindow);
        const bal = await provider.getBalance(address);
        if (!mounted) return;
        setBalance(ethers.formatEther(bal)); // human-readable
      } catch (e: any) {
        console.error("balance error", e);
        onError?.(String(e?.message ?? e));
        setBalance(null);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [address, onError]);

  if (!address) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <div>
        <strong>Balance:</strong> {balance ?? "loading..."} {/* in ETH/MATIC units */}
      </div>
    </div>
  );
}
