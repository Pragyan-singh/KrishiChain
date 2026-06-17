// src/App.tsx
import React, { Suspense, lazy } from "react";
import { WagmiProvider, useAccount, useConnect, useDisconnect } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { config } from "./WagmiConfig";
import { AuthProvider, useAuth } from "./contexts/AuthContext";

const Authentication = lazy(() => import("./components/Authentication"));
const Dashboard = lazy(() => import("./components/Dashboard"));

const queryClient = new QueryClient();

function AppContent() {
  const { user, loading, logout } = useAuth();
  const { address, isConnected } = useAccount();
  const { connectors, connectAsync, isPending } = useConnect();
  const { disconnect } = useDisconnect();

  const shortConnectedAddress = address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "";
  const walletMatchesUser =
    !!user?.walletAddress &&
    !!address &&
    user.walletAddress.toLowerCase() === address.toLowerCase();

  async function handleConnect() {
    const preferred =
      connectors.find((c) => c.id === "metaMask") ||
      connectors.find((c) => c.id === "injected") ||
      connectors[0];

    if (!preferred) {
      alert("No wallet connector available. Please install MetaMask or another web3 wallet.");
      return;
    }

    try {
      await connectAsync?.({ connector: preferred as any });
    } catch (err: any) {
      console.error("connect error:", err);
      alert(`Connect error: ${err?.message ?? err}`);
    }
  }

  async function handleDisconnect() {
    try {
      await (disconnect as any)?.();
    } catch (err: any) {
      console.error("disconnect error:", err);
    }
  }

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontSize: '1.2rem',
        color: '#6b7280'
      }}>
        Loading KrishiChain...
      </div>
    );
  }

  if (!user) {
    return (
      <Suspense fallback={contentLoader}>
        <Authentication />
      </Suspense>
    );
  }

  return (
    <div>
      {/* Navigation Bar */}
      <nav style={{
        backgroundColor: "#1f2937",
        padding: "1rem 2rem",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
      }}>
        <div style={{ 
          color: "white", 
          fontSize: "1.5rem", 
          fontWeight: "700",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem"
        }}>
          🌾 KrishiChain
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ 
            display: "flex", 
            alignItems: "center", 
            gap: "0.5rem",
            padding: "0.5rem 1rem",
            backgroundColor: "#374151",
            borderRadius: "6px"
          }}>
            <span style={{ 
              color: "#d1d5db",
              fontSize: "0.875rem",
              textTransform: "capitalize"
            }}>
              {user.role} • {user.name}
            </span>
            <span style={{ 
              color: "#9ca3af",
              fontSize: "0.75rem",
              fontFamily: "monospace"
            }}>
              {user.walletAddress.slice(0, 6)}...{user.walletAddress.slice(-4)}
            </span>
          </div>

          {/* Wallet connect (post-login) */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            {isConnected ? (
              <>
                <div
                  title={address ?? ""}
                  style={{
                    padding: "0.5rem 0.75rem",
                    backgroundColor: walletMatchesUser ? "#064e3b" : "#92400e",
                    color: "white",
                    borderRadius: "6px",
                    fontSize: "0.75rem",
                    fontFamily: "monospace",
                  }}
                >
                  {shortConnectedAddress}
                </div>
                <button
                  onClick={handleDisconnect}
                  style={{
                    padding: "0.5rem 1rem",
                    backgroundColor: "#6b7280",
                    color: "white",
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer",
                    fontSize: "0.875rem",
                    fontWeight: "500",
                  }}
                >
                  Disconnect
                </button>
              </>
            ) : (
              <button
                onClick={handleConnect}
                disabled={isPending}
                style={{
                  padding: "0.5rem 1rem",
                  backgroundColor: "#10b981",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  cursor: isPending ? "not-allowed" : "pointer",
                  fontSize: "0.875rem",
                  fontWeight: "600",
                  opacity: isPending ? 0.7 : 1,
                }}
              >
                {isPending ? "Connecting…" : "Connect Wallet"}
              </button>
            )}
          </div>

          <button
            onClick={() => logout()}
            style={{
              padding: "0.5rem 1rem",
              backgroundColor: "#ef4444",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontSize: "0.875rem",
              fontWeight: "500"
            }}
          >
            Logout
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <Suspense fallback={contentLoader}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
  const contentLoader = (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        height: "50vh",
        fontSize: "1.1rem",
        color: "#6b7280",
      }}
    >
      Loading...
    </div>
  );
