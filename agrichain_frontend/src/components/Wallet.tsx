// src/components/Wallet.tsx
import React from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";

/**
 * Wallet component (wagmi v2 friendly)
 * - Uses only fields that are widely available across wagmi v2 minor versions
 * - Avoids JSX.Element return type to bypass "Cannot find namespace 'JSX'" TS issue
 */
export default function Wallet(): React.ReactElement {
  const { address, isConnected } = useAccount();
  const { connectors, connectAsync } = useConnect();
  const { disconnect } = useDisconnect();

  const shortAddress = address ? `${address.slice(0, 6)}...${address.slice(-4)}` : null;

  async function handleConnect(conn: typeof connectors[number]) {
    try {
      // some wagmi typings are strict about the connector param shape; cast to any to be safe
      await connectAsync?.({ connector: conn as any });
    } catch (err: any) {
      console.error("connect error:", err);
      // replace alert with nicer UI in production
      alert(`Connect error: ${err?.message ?? err}`);
    }
  }

  async function handleDisconnect() {
    try {
      // disconnect may be sync or async depending on the version; call and ignore return
      await (disconnect as any)?.();
    } catch (err: any) {
      console.error("disconnect error:", err);
    }
  }

  return (
    <div style={{ border: "1px solid #eee", padding: 12, borderRadius: 8, minWidth: 260 }}>
      {isConnected ? (
        <>
          <div style={{ marginBottom: 8 }}>
            <strong>Connected</strong>
          </div>
          <div style={{ fontSize: 13, marginBottom: 6 }}>{shortAddress}</div>

          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={handleDisconnect}>Disconnect</button>
          </div>
        </>
      ) : (
        <>
          <div style={{ marginBottom: 8 }}>
            <strong>Connect Wallet</strong>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {connectors.map((c) => (
              <button
                key={c.id}
                onClick={() => handleConnect(c)}
                disabled={!c.ready}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>{c.name}</span>
                {!c.ready && <small style={{ marginLeft: 8, color: "#888" }}>Unavailable</small>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
