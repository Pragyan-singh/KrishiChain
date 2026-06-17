// src/components/LenderDashboard.tsx
import React, { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { ethers } from "ethers";
import { getTokenInfo, TokenInfo } from "../utils/metadata";
import { API_BASE_URL } from "../config";

interface Loan {
  id: number;
  loanId: number;
  borrower: string;
  lender: string | null;
  principal: string;
  interestBps: number;
  dueTs: number;
  status: string;
  createdAt: string;
  nft?: {
    id: number;
    tokenId: number;
    contract: string;
    metadataUri: string;
  };
  tokenInfo?: TokenInfo;
}

interface LenderDashboardProps {
  userAddress: string;
}

export default function LenderDashboard({ userAddress }: LenderDashboardProps) {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");
  const [actionLoading, setActionLoading] = useState<string>("");
  const { address } = useAccount();

  useEffect(() => {
    fetchLoans();
  }, []);

  const fetchLoans = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/loans/${userAddress}`);
      if (!response.ok) throw new Error("Failed to fetch loans");
      const data = await response.json();
      
      // Fetch token metadata for each loan
      const loansWithMetadata = await Promise.all(
        data.map(async (loan: Loan) => {
          try {
            if (loan.nft?.metadataUri) {
              const tokenInfo = await getTokenInfo(loan.nft.tokenId, loan.nft.metadataUri);
              return { ...loan, tokenInfo };
            }
            return loan;
          } catch (error) {
            console.error(`Failed to fetch metadata for loan ${loan.loanId}:`, error);
            return loan;
          }
        })
      );
      
      setLoans(loansWithMetadata);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load loans");
    } finally {
      setLoading(false);
    }
  };

  const handleFundWallet = async () => {
    if (!address) {
      setError("Please connect your wallet first");
      return;
    }

    setActionLoading("fund");
    setError("");
    setSuccess("");

    try {
      // Load addresses
      const response = await fetch("/addresses.localhost.json");
      const addresses = await response.json();

      if (!(window as any).ethereum) {
        throw new Error("No wallet found");
      }

      const provider = new ethers.BrowserProvider((window as any).ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();

      // Ensure localhost network
      const network = await provider.getNetwork();
      if (network.chainId !== 31337n) {
        throw new Error("Please switch to Localhost network");
      }

      const stablecoinAbi = [
        "function mint(address to, uint256 amount)",
        "function balanceOf(address account) view returns (uint256)"
      ];

      const stablecoin = new ethers.Contract(addresses.stablecoin, stablecoinAbi, signer);

      const amount = BigInt(1000000000); // 1000 mUSD

      const mintTx = await stablecoin.mint(address, amount);
      await mintTx.wait();

      const balance = await stablecoin.balanceOf(address);
      const formatted = (Number(balance) / 1_000_000).toFixed(2);
      setSuccess(`Minted 1000.00 mUSD to lender wallet. Current balance: ${formatted} mUSD`);
    } catch (err: any) {
      setError(err.message || "Failed to fund lender wallet");
    } finally {
      setActionLoading("");
    }
  };

  const handleClaimCollateral = async (loanId: number) => {
    if (!address) {
      setError("Please connect your wallet first");
      return;
    }

    setActionLoading(`claim-${loanId}`);
    setError("");
    setSuccess("");

    try {
      // Load addresses
      const response = await fetch("/addresses.localhost.json");
      const addresses = await response.json();

      if (!(window as any).ethereum) {
        throw new Error("No wallet found");
      }

      const provider = new ethers.BrowserProvider((window as any).ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();

      // Ensure localhost network
      const network = await provider.getNetwork();
      if (network.chainId !== 31337n) {
        throw new Error("Please switch to Localhost network");
      }

      // Get contract instance
      const loanPoolAbi = [
        "function claimCollateral(uint256 loanId)"
      ];
      const loanPool = new ethers.Contract(addresses.loanPool, loanPoolAbi, signer);

      // Claim collateral
      const tx = await loanPool.claimCollateral(loanId);
      await tx.wait();

      setSuccess(`Collateral claimed successfully for loan #${loanId}! Transaction: ${tx.hash}`);
      fetchLoans(); // Refresh loans
    } catch (err: any) {
      setError(err.message || "Failed to claim collateral");
    } finally {
      setActionLoading("");
    }
  };

  const formatAmount = (amount: string) => {
    const amountNum = parseInt(amount) / 1000000; // Convert from 6 decimals
    return `${amountNum.toFixed(2)} mUSD`;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString();
  };

  const isLoanOverdue = (dueTs: number) => {
    return Date.now() / 1000 > dueTs;
  };

  if (loading) {
    return (
      <div style={{ 
        display: "flex", 
        justifyContent: "center", 
        alignItems: "center", 
        height: "50vh",
        fontSize: "1.2rem"
      }}>
        Loading lender dashboard...
      </div>
    );
  }

  return (
    <div style={{ 
      minHeight: "100vh", 
      backgroundColor: "#f8fafc",
      fontFamily: "system-ui, sans-serif"
    }}>
      {/* Header */}
      <header style={{
        backgroundColor: "white",
        padding: "1rem 2rem",
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center"
      }}>
        <h1 style={{ margin: 0, color: "#1f2937" }}>💰 Lender Dashboard</h1>
        <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>
          {address?.slice(0, 6)}...{address?.slice(-4)}
        </div>
      </header>

      {/* Main Content */}
      <main style={{ padding: "2rem", maxWidth: "1200px", margin: "0 auto" }}>
        {/* Lender Wallet Funding Section */}
        <div style={{
          backgroundColor: "white",
          borderRadius: "12px",
          padding: "2rem",
          marginBottom: "2rem",
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
        }}>
          <h2 style={{ marginTop: 0, marginBottom: "1rem", color: "#374151" }}>
            Fund Lender Wallet
          </h2>
          <p style={{ color: "#6b7280", marginBottom: "1.5rem" }}>
            On localhost, mint test mUSD to your lender wallet so borrowers can draw loans from you.
          </p>
          
          <button
            onClick={handleFundWallet}
            disabled={actionLoading === "fund"}
            style={{
              padding: "0.75rem 1.5rem",
              backgroundColor: actionLoading === "fund" ? "#9ca3af" : "#3b82f6",
              color: "white",
              border: "none",
              borderRadius: "6px",
              fontSize: "1rem",
              fontWeight: "500",
              cursor: actionLoading === "fund" ? "not-allowed" : "pointer"
            }}
          >
            {actionLoading === "fund" ? "Funding..." : "Mint 1000 mUSD"}
          </button>
        </div>

        {/* Active Loans Section */}
        <div style={{
          backgroundColor: "white",
          borderRadius: "12px",
          padding: "2rem",
          marginBottom: "2rem",
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
        }}>
          <div style={{ 
            display: "flex", 
            justifyContent: "space-between", 
            alignItems: "center",
            marginBottom: "1.5rem"
          }}>
            <h2 style={{ margin: 0, color: "#374151" }}>Active Loans</h2>
            <button
              onClick={fetchLoans}
              style={{
                padding: "0.5rem 1rem",
                backgroundColor: "#6b7280",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer"
              }}
            >
              Refresh
            </button>
          </div>

          {loans.length === 0 ? (
            <div style={{
              textAlign: "center",
              padding: "3rem",
              color: "#6b7280"
            }}>
              <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>📊</div>
              <h3 style={{ marginBottom: "0.5rem" }}>No active loans</h3>
              <p>Loans will appear here when borrowers request them</p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "1rem" }}>
              {loans.map((loan) => (
                <div key={loan.id} style={{
                  padding: "1.5rem",
                  border: "1px solid #e5e7eb",
                  borderRadius: "8px",
                  backgroundColor: "#fafafa"
                }}>
                  <div style={{ 
                    display: "grid", 
                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", 
                    gap: "1rem",
                    marginBottom: "1rem"
                  }}>
                    <div>
                      <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>Loan ID</div>
                      <div style={{ fontWeight: "500" }}>#{loan.loanId}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>Principal</div>
                      <div style={{ fontWeight: "500", color: "#059669" }}>
                        {formatAmount(loan.principal)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>Interest Rate</div>
                      <div style={{ fontWeight: "500" }}>{loan.interestBps / 100}%</div>
                    </div>
                    <div>
                      <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>Due Date</div>
                      <div style={{ 
                        fontWeight: "500",
                        color: isLoanOverdue(loan.dueTs) ? "#dc2626" : "#374151"
                      }}>
                        {formatDate(loan.dueTs)}
                        {isLoanOverdue(loan.dueTs) && " (Overdue)"}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>Borrower</div>
                      <div style={{ fontFamily: "monospace", fontSize: "0.875rem" }}>
                        {loan.borrower.slice(0, 6)}...{loan.borrower.slice(-4)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>Collateral Token</div>
                      <div style={{ fontWeight: "500" }}>
                        {loan.tokenInfo?.name || `Crop #${loan.nft?.tokenId ?? "N/A"}`}
                      </div>
                      {loan.tokenInfo?.description && (
                        <div style={{ 
                          fontSize: "0.75rem", 
                          color: "#9ca3af",
                          fontStyle: "italic",
                          marginTop: "0.25rem"
                        }}>
                          {loan.tokenInfo.description}
                        </div>
                      )}
                    </div>
                  </div>

                  {loan.lender?.toLowerCase() === address?.toLowerCase() && (
                    <div style={{ display: "flex", gap: "1rem" }}>
                      {isLoanOverdue(loan.dueTs) && (
                        <button
                          onClick={() => handleClaimCollateral(loan.loanId)}
                          disabled={actionLoading === `claim-${loan.loanId}`}
                          style={{
                            padding: "0.5rem 1rem",
                            backgroundColor: actionLoading === `claim-${loan.loanId}` ? "#9ca3af" : "#dc2626",
                            color: "white",
                            border: "none",
                            borderRadius: "6px",
                            cursor: actionLoading === `claim-${loan.loanId}` ? "not-allowed" : "pointer"
                          }}
                        >
                          {actionLoading === `claim-${loan.loanId}` ? "Claiming..." : "Claim Collateral"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Status Messages */}
        {error && (
          <div style={{
            padding: "1rem",
            backgroundColor: "#fef2f2",
            borderRadius: "8px",
            color: "#dc2626",
            marginBottom: "1rem"
          }}>
            <strong>Error:</strong> {error}
          </div>
        )}

        {success && (
          <div style={{
            padding: "1rem",
            backgroundColor: "#f0fdf4",
            borderRadius: "8px",
            color: "#166534",
            marginBottom: "1rem"
          }}>
            <strong>Success:</strong> {success}
          </div>
        )}
      </main>
    </div>
  );
}
