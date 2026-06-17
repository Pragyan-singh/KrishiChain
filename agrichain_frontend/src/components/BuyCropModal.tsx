// src/components/BuyCropModal.tsx
import React, { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { ethers } from "ethers";
import { getTokenInfo, TokenInfo } from "../utils/metadata";

interface CropListing {
  id: number;
  listingId: number;
  nft: {
    id: number;
    tokenId: number;
    contract: string;
    metadataUri: string;
  };
  seller: string;
  price: string;
  active: boolean;
  createdAt: string;
  tokenInfo?: TokenInfo;
}

interface BuyCropModalProps {
  listing: CropListing;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function BuyCropModal({ listing, isOpen, onClose, onSuccess }: BuyCropModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [feeBps, setFeeBps] = useState<number>(200);
  const { address } = useAccount();

  useEffect(() => {
    if (isOpen && listing) {
      // If tokenInfo is already provided from parent, use it
      if (listing.tokenInfo) {
        setTokenInfo(listing.tokenInfo);
      } else {
        // Otherwise fetch it
        getTokenInfo(listing.nft.tokenId, listing.nft.metadataUri)
          .then(setTokenInfo)
          .catch(error => {
            console.error('Failed to fetch token metadata:', error);
            setTokenInfo(null);
          });
      }
    }
  }, [isOpen, listing]);

  const formatPrice = (price: string) => {
    const priceNum = parseInt(price) / 1000000; // Convert from 6 decimals
    return `${priceNum.toFixed(2)} mUSD`;
  };

  const feeRate = feeBps / 100;
  const feeAmount = (parseInt(listing.price) * feeBps) / 10000 / 1000000;
  const totalAmount = (parseInt(listing.price) * (10000 + feeBps)) / 10000 / 1000000;

  const getReadableError = (err: any) => {
    const raw =
      err?.shortMessage ||
      err?.reason ||
      err?.info?.error?.message ||
      err?.data?.message ||
      err?.message ||
      "Transaction failed";

    if (String(raw).includes("inactive")) {
      return "This listing is no longer active. Please refresh marketplace listings.";
    }
    if (String(raw).includes("pay seller") || String(raw).includes("pay fee")) {
      return "Payment failed. Please retry; allowance/balance may be insufficient.";
    }
    return String(raw);
  };

  const handleBuy = async () => {
    if (!address) {
      setError("Please connect your wallet first");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // Load addresses from the deployed contracts
      const response = await fetch("/addresses.localhost.json");
      const addresses = await response.json();

      if (!(window as any).ethereum) {
        throw new Error("No wallet found");
      }

      const provider = new ethers.BrowserProvider((window as any).ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();

      // Ensure we're on localhost (31337)
      const network = await provider.getNetwork();
      if (network.chainId !== 31337n) {
        throw new Error("Please switch to Localhost network");
      }

      // Get contract instances
      const marketplaceAbi = [
        "function buy(uint256 listingId)",
        "function feeBps() view returns (uint256)",
        "function listings(uint256) view returns (address seller, address nft, uint256 tokenId, uint256 price, bool active)"
      ];
      const stablecoinAbi = [
        "function mint(address to, uint256 amount)",
        "function approve(address spender, uint256 amount) returns (bool)",
        "function balanceOf(address account) view returns (uint256)"
      ];

      const marketplace = new ethers.Contract(addresses.marketplace, marketplaceAbi, signer);
      const stablecoin = new ethers.Contract(addresses.stablecoin, stablecoinAbi, signer);

      const onChainFeeBps = await marketplace.feeBps();
      const liveListing = await marketplace.listings(listing.listingId);
      if (!liveListing.active) {
        throw new Error("inactive");
      }

      setFeeBps(Number(onChainFeeBps));

      // Calculate total amount needed (price + on-chain fee)
      const price = BigInt(liveListing.price);
      const fee = (price * BigInt(onChainFeeBps)) / 10000n;
      const totalAmount = price + fee;

      // Mint stablecoin for the buyer (localhost only)
      const mintTx = await stablecoin.mint(address, totalAmount);
      await mintTx.wait();

      // Approve marketplace to spend stablecoin
      const approveTx = await stablecoin.approve(addresses.marketplace, totalAmount);
      await approveTx.wait();

      // Buy the listing
      const buyTx = await marketplace.buy(listing.listingId);
      await buyTx.wait();

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(getReadableError(err));
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: "white",
        padding: "2rem",
        borderRadius: "12px",
        maxWidth: "500px",
        width: "90%",
        maxHeight: "90vh",
        overflow: "auto"
      }}>
        <h2 style={{ marginTop: 0, marginBottom: "1rem" }}>Buy Crop Token</h2>
        
        <div style={{ marginBottom: "1rem" }}>
          <h3>{tokenInfo?.name || `Crop Token #${listing.nft.tokenId}`}</h3>
          {tokenInfo?.description && (
            <p style={{ 
              margin: "0.5rem 0", 
              color: "#6b7280", 
              fontSize: "0.875rem",
              fontStyle: "italic"
            }}>
              {tokenInfo.description}
            </p>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
            <span>Price:</span>
            <span style={{ fontWeight: "600", color: "#059669" }}>
              {formatPrice(listing.price)}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
            <span>Fee ({feeRate.toFixed(2)}%):</span>
            <span style={{ color: "#6b7280" }}>
              {feeAmount.toFixed(2)} mUSD
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
            <span><strong>Total:</strong></span>
            <span style={{ fontWeight: "600", color: "#059669" }}>
              {totalAmount.toFixed(2)} mUSD
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Seller:</span>
            <span style={{ fontFamily: "monospace", fontSize: "0.875rem" }}>
              {listing.seller.slice(0, 6)}...{listing.seller.slice(-4)}
            </span>
          </div>
        </div>

        <div style={{ marginBottom: "1rem", padding: "1rem", backgroundColor: "#f0f9ff", borderRadius: "8px" }}>
          <div style={{ fontSize: "0.875rem", color: "#0369a1" }}>
            <strong>Note:</strong> This will mint the required stablecoin amount to your wallet and execute the purchase.
          </div>
        </div>

        {error && (
          <div style={{ 
            marginBottom: "1rem", 
            padding: "1rem", 
            backgroundColor: "#fef2f2", 
            borderRadius: "8px",
            color: "#dc2626"
          }}>
            {error}
          </div>
        )}

        <div style={{ display: "flex", gap: "1rem", justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            disabled={loading}
            style={{
              padding: "0.75rem 1.5rem",
              backgroundColor: "#6b7280",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: loading ? "not-allowed" : "pointer"
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleBuy}
            disabled={loading}
            style={{
              padding: "0.75rem 1.5rem",
              backgroundColor: loading ? "#9ca3af" : "#059669",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: loading ? "not-allowed" : "pointer"
            }}
          >
            {loading ? "Processing..." : "Confirm Purchase"}
          </button>
        </div>
      </div>
    </div>
  );
}
