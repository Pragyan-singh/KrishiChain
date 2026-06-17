// src/components/SellerDashboard.tsx
import React, { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { ethers } from "ethers";
import FileUpload from "./FileUpload";
import { uploadCropToIPFS, CropMetadata } from "../utils/ipfs";
import { getTokenInfo, TokenInfo } from "../utils/metadata";

interface SellerDashboardProps {
  userAddress: string;
}

export default function SellerDashboard({ userAddress }: SellerDashboardProps) {
  const [mintForm, setMintForm] = useState({
    cropName: "",
    description: "",
    cropType: "",
    weight: 1000,
    harvestDate: new Date().toISOString().split('T')[0],
    location: "",
    quality: "Good",
    farmer: userAddress
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [listForm, setListForm] = useState({
    tokenId: 1,
    price: 1000000 // 1 mUSD in 6 decimals
  });
  const [ownedTokens, setOwnedTokens] = useState<TokenInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");
  const { address } = useAccount();

  // Fetch owned tokens
  const fetchOwnedTokens = async () => {
    if (!address) return;
    
    try {
      const response = await fetch("/addresses.localhost.json");
      const addresses = await response.json();
      
      if (!(window as any).ethereum) return;
      
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const network = await provider.getNetwork();
      if (network.chainId !== 31337n) {
        console.warn("fetchOwnedTokens: wrong network, expected 31337n, got", network.chainId);
        setError("Please switch your wallet to the Localhost 8545 (Hardhat) network.");
        return;
      }

      const code = await provider.getCode(addresses.crop);
      if (!code || code === "0x") {
        console.warn("fetchOwnedTokens: no contract code at crop token address", addresses.crop);
        setError("CropToken contract is not deployed on this network. Run the Hardhat deploy script on localhost.");
        return;
      }

      const signer = await provider.getSigner();
      
      const cropTokenAbi = [
        "function balanceOf(address owner) view returns (uint256)",
        "function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)",
        "function tokenURI(uint256 tokenId) view returns (string)"
      ];
      const cropToken = new ethers.Contract(addresses.crop, cropTokenAbi, signer);

      let balance: bigint;
      try {
        balance = await cropToken.balanceOf(address);
      } catch (e) {
        console.error("fetchOwnedTokens: balanceOf failed", e);
        setError("Failed to read your crop tokens. Make sure contracts are deployed and you're on the Localhost network.");
        return;
      }
      const tokens: TokenInfo[] = [];
      
      for (let i = 0; i < Number(balance); i++) {
        const tokenId = await cropToken.tokenOfOwnerByIndex(address, i);
        const tokenURI = await cropToken.tokenURI(tokenId);
        
        // Use the metadata utility to fetch token info
        try {
          const tokenInfo = await getTokenInfo(Number(tokenId), tokenURI);
          tokens.push(tokenInfo);
        } catch (error) {
          console.error(`Failed to fetch metadata for token ${tokenId}:`, error);
          // Fallback to basic info
          tokens.push({
            tokenId: Number(tokenId),
            name: `Token #${tokenId}`,
            description: "No description available"
          });
        }
      }
      
      setOwnedTokens(tokens);
    } catch (err) {
      console.error("Failed to fetch owned tokens:", err);
    }
  };

  // Load owned tokens when component mounts or address changes
  useEffect(() => {
    fetchOwnedTokens();
  }, [address]);

  const handleMint = async () => {
    if (!address) {
      setError("Please connect your wallet first");
      return;
    }

    // Validate form
    if (!mintForm.cropName || !mintForm.cropType) {
      setError("Please fill in crop name and type");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      // Upload to IPFS first
      setSuccess("Uploading to IPFS...");
      
      const metadata: Omit<CropMetadata, 'image' | 'video'> = {
        name: mintForm.cropName,
        description: mintForm.description || `Fresh ${mintForm.cropType} harvested on ${mintForm.harvestDate}`,
        attributes: {
          harvestDate: mintForm.harvestDate,
          weight: mintForm.weight,
          cropType: mintForm.cropType,
          farmer: mintForm.farmer,
          location: mintForm.location,
          quality: mintForm.quality
        }
      };

      const ipfsUri = await uploadCropToIPFS(selectedFile, metadata);
      setSuccess("Uploaded to IPFS! Minting token...");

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
      const cropTokenAbi = [
        "function mintMyCrop(string tokenUri, uint256 weightKg, uint256 harvestDate) returns (uint256)",
        "function ownerOf(uint256 tokenId) view returns (address)"
      ];
      const cropToken = new ethers.Contract(addresses.crop, cropTokenAbi, signer);

      // Convert harvest date to Unix timestamp
      const harvestTimestamp = Math.floor(new Date(mintForm.harvestDate).getTime() / 1000);

      // Mint the crop token
      const tx = await cropToken.mintMyCrop(
        ipfsUri,
        BigInt(mintForm.weight),
        BigInt(harvestTimestamp)
      );
      await tx.wait();

      setSuccess(`Crop token "${mintForm.cropName}" minted successfully! Transaction: ${tx.hash}`);
      
      // Refresh owned tokens list
      await fetchOwnedTokens();
      
      // Reset form
      setMintForm({
        cropName: "",
        description: "",
        cropType: "",
        weight: 1000,
        harvestDate: new Date().toISOString().split('T')[0],
        location: "",
        quality: "Good",
        farmer: userAddress
      });
      setSelectedFile(null);
    } catch (err: any) {
      setError(err.message || "Failed to mint crop token");
    } finally {
      setLoading(false);
    }
  };

  const handleList = async () => {
    if (!address) {
      setError("Please connect your wallet first");
      return;
    }

    setLoading(true);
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

      // Get contract instances
      const cropTokenAbi = [
        "function approve(address to, uint256 tokenId)",
        "function ownerOf(uint256 tokenId) view returns (address)"
      ];
      const marketplaceAbi = [
        "function list(address nft, uint256 tokenId, uint256 price) returns (uint256)"
      ];

      const cropToken = new ethers.Contract(addresses.crop, cropTokenAbi, signer);
      const marketplace = new ethers.Contract(addresses.marketplace, marketplaceAbi, signer);

      // Check if user owns the token
      const owner = await cropToken.ownerOf(listForm.tokenId);
      if (owner.toLowerCase() !== address.toLowerCase()) {
        throw new Error(`You don't own token #${listForm.tokenId}`);
      }

      // Approve marketplace to transfer the token
      const approveTx = await cropToken.approve(addresses.marketplace, listForm.tokenId);
      await approveTx.wait();

      // List the token
      const listTx = await marketplace.list(addresses.crop, listForm.tokenId, BigInt(listForm.price));
      await listTx.wait();

      setSuccess(`Token #${listForm.tokenId} listed successfully! Price: ${(listForm.price / 1000000).toFixed(2)} mUSD`);
      
      // Refresh owned tokens list
      await fetchOwnedTokens();
      
      // Reset form
      setListForm({
        tokenId: 1,
        price: 1000000
      });
    } catch (err: any) {
      setError(err.message || "Failed to list token");
    } finally {
      setLoading(false);
    }
  };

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
        <h1 style={{ margin: 0, color: "#1f2937" }}>🌾 Seller Dashboard</h1>
        <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>
          {address?.slice(0, 6)}...{address?.slice(-4)}
        </div>
      </header>

      {/* Main Content */}
      <main style={{ padding: "2rem", maxWidth: "800px", margin: "0 auto" }}>
        {/* Mint Crop Token Section */}
        <div style={{
          backgroundColor: "white",
          borderRadius: "12px",
          padding: "2rem",
          marginBottom: "2rem",
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
        }}>
          <h2 style={{ marginTop: 0, marginBottom: "1.5rem", color: "#374151" }}>
            Mint Crop Token
          </h2>
          
          <div style={{ display: "grid", gap: "1rem" }}>
            <div>
              <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                Crop Name: *
              </label>
              <input
                type="text"
                value={mintForm.cropName}
                onChange={(e) => setMintForm({...mintForm, cropName: e.target.value})}
                placeholder="e.g., Organic Wheat Batch #1"
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  border: "1px solid #d1d5db",
                  borderRadius: "6px",
                  fontSize: "1rem"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                Crop Type: *
              </label>
              <select
                value={mintForm.cropType}
                onChange={(e) => setMintForm({...mintForm, cropType: e.target.value})}
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  border: "1px solid #d1d5db",
                  borderRadius: "6px",
                  fontSize: "1rem"
                }}
              >
                <option value="">Select crop type</option>
                <option value="Wheat">Wheat</option>
                <option value="Rice">Rice</option>
                <option value="Corn">Corn</option>
                <option value="Soybean">Soybean</option>
                <option value="Cotton">Cotton</option>
                <option value="Potato">Potato</option>
                <option value="Tomato">Tomato</option>
                <option value="Onion">Onion</option>
                <option value="Carrot">Carrot</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                Description:
              </label>
              <textarea
                value={mintForm.description}
                onChange={(e) => setMintForm({...mintForm, description: e.target.value})}
                placeholder="Describe your crop, growing conditions, etc."
                rows={3}
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  border: "1px solid #d1d5db",
                  borderRadius: "6px",
                  fontSize: "1rem",
                  resize: "vertical"
                }}
              />
            </div>

            <FileUpload
              onFileSelect={setSelectedFile}
              onRemove={() => setSelectedFile(null)}
              selectedFile={selectedFile}
              accept="image/*,video/*"
              maxSize={10}
              label="Crop Image/Video (Optional)"
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                  Weight (kg): *
                </label>
                <input
                  type="number"
                  value={mintForm.weight}
                  onChange={(e) => setMintForm({...mintForm, weight: parseInt(e.target.value)})}
                  min="1"
                  style={{
                    width: "100%",
                    padding: "0.75rem",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "1rem"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                  Harvest Date: *
                </label>
                <input
                  type="date"
                  value={mintForm.harvestDate}
                  onChange={(e) => setMintForm({...mintForm, harvestDate: e.target.value})}
                  style={{
                    width: "100%",
                    padding: "0.75rem",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "1rem"
                  }}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                  Location:
                </label>
                <input
                  type="text"
                  value={mintForm.location}
                  onChange={(e) => setMintForm({...mintForm, location: e.target.value})}
                  placeholder="e.g., Punjab, India"
                  style={{
                    width: "100%",
                    padding: "0.75rem",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "1rem"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                  Quality:
                </label>
                <select
                  value={mintForm.quality}
                  onChange={(e) => setMintForm({...mintForm, quality: e.target.value})}
                  style={{
                    width: "100%",
                    padding: "0.75rem",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "1rem"
                  }}
                >
                  <option value="Excellent">Excellent</option>
                  <option value="Good">Good</option>
                  <option value="Fair">Fair</option>
                  <option value="Poor">Poor</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                Farmer Address:
              </label>
              <input
                type="text"
                value={mintForm.farmer}
                onChange={(e) => setMintForm({...mintForm, farmer: e.target.value})}
                placeholder="0x..."
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  border: "1px solid #d1d5db",
                  borderRadius: "6px",
                  fontSize: "1rem"
                }}
              />
            </div>

            <button
              onClick={handleMint}
              disabled={loading}
              style={{
                width: "100%",
                padding: "0.75rem",
                backgroundColor: loading ? "#9ca3af" : "#3b82f6",
                color: "white",
                border: "none",
                borderRadius: "6px",
                fontSize: "1rem",
                fontWeight: "500",
                cursor: loading ? "not-allowed" : "pointer"
              }}
            >
              {loading ? "Minting..." : "Mint Crop Token"}
            </button>
          </div>
        </div>

        {/* List Token Section */}
        <div style={{
          backgroundColor: "white",
          borderRadius: "12px",
          padding: "2rem",
          marginBottom: "2rem",
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
            <h2 style={{ margin: 0, color: "#374151" }}>
              List Token on Marketplace
            </h2>
            <button
              onClick={fetchOwnedTokens}
              style={{
                padding: "0.5rem 1rem",
                backgroundColor: "#3b82f6",
                color: "white",
                border: "none",
                borderRadius: "6px",
                fontSize: "0.875rem",
                cursor: "pointer"
              }}
            >
              Refresh Tokens
            </button>
          </div>
          
          <div style={{ display: "grid", gap: "1rem" }}>
            {ownedTokens.length === 0 ? (
              <div style={{ 
                padding: "1rem", 
                backgroundColor: "#f3f4f6", 
                borderRadius: "6px", 
                textAlign: "center",
                color: "#6b7280"
              }}>
                No tokens owned. Mint a crop token first!
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                    Select Token:
                  </label>
                  <select
                    value={listForm.tokenId}
                    onChange={(e) => setListForm({...listForm, tokenId: parseInt(e.target.value)})}
                    style={{
                      width: "100%",
                      padding: "0.75rem",
                      border: "1px solid #d1d5db",
                      borderRadius: "6px",
                      fontSize: "1rem",
                      backgroundColor: "white"
                    }}
                  >
                    <option value="">Select a token...</option>
                    {ownedTokens.map((token) => (
                      <option key={token.tokenId} value={token.tokenId}>
                        {token.name}
                      </option>
                    ))}
                  </select>
                  {listForm.tokenId && (
                    <div style={{ 
                      marginTop: "0.5rem", 
                      fontSize: "0.875rem", 
                      color: "#6b7280",
                      fontStyle: "italic"
                    }}>
                      {ownedTokens.find(t => t.tokenId === listForm.tokenId)?.description}
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
                    Price (mUSD):
                  </label>
                  <input
                    type="number"
                    value={listForm.price / 1000000}
                    onChange={(e) => setListForm({...listForm, price: parseInt(e.target.value) * 1000000})}
                    step="0.01"
                    min="0"
                    placeholder="Enter price in mUSD"
                    style={{
                      width: "100%",
                      padding: "0.75rem",
                      border: "1px solid #d1d5db",
                      borderRadius: "6px",
                      fontSize: "1rem"
                    }}
                  />
                </div>
              </div>
            )}

            {ownedTokens.length > 0 && (
              <button
                onClick={handleList}
                disabled={loading || !listForm.tokenId}
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  backgroundColor: (loading || !listForm.tokenId) ? "#9ca3af" : "#059669",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "1rem",
                  fontWeight: "500",
                  cursor: (loading || !listForm.tokenId) ? "not-allowed" : "pointer"
                }}
              >
                {loading ? "Listing..." : "List Token"}
              </button>
            )}
          </div>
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
