// src/components/Marketplace.tsx
import React, { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import BuyCropModal from "./BuyCropModal";
import { getTokenInfo, TokenInfo } from "../utils/metadata";
import { API_BASE_URL } from "../config";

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

interface OwnedCrop {
  id: number;
  tokenId: number;
  contract: string;
  metadataUri: string;
  tokenInfo?: TokenInfo;
}

interface MarketplaceProps {
  userRole: "seller" | "buyer" | "lender";
  userAddress: string;
}

export default function Marketplace({ userRole, userAddress }: MarketplaceProps) {
  const [listings, setListings] = useState<CropListing[]>([]);
  const [ownedCrops, setOwnedCrops] = useState<OwnedCrop[]>([]);
  const [loading, setLoading] = useState(true);
  const [ownedLoading, setOwnedLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [selectedListing, setSelectedListing] = useState<CropListing | null>(null);
  const [showBuyModal, setShowBuyModal] = useState(false);
  const { address } = useAccount();

  useEffect(() => {
    fetchListings();
  }, []);

  useEffect(() => {
    if (userRole === "buyer" && userAddress) {
      fetchOwnedCrops();
    }
  }, [userRole, userAddress]);

  const fetchListings = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/listings`);
      if (!response.ok) throw new Error("Failed to fetch listings");
      const data = await response.json();
      
      // Fetch token metadata for each listing
      const listingsWithMetadata = await Promise.all(
        data.map(async (listing: CropListing) => {
          try {
            const tokenInfo = await getTokenInfo(listing.nft.tokenId, listing.nft.metadataUri);
            return { ...listing, tokenInfo };
          } catch (error) {
            console.error(`Failed to fetch metadata for token ${listing.nft.tokenId}:`, error);
            return listing;
          }
        })
      );
      
      setListings(listingsWithMetadata);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load listings");
    } finally {
      setLoading(false);
    }
  };

  const handleBuy = (listing: CropListing) => {
    setSelectedListing(listing);
    setShowBuyModal(true);
  };

  const handleBuySuccess = () => {
    fetchListings(); // Refresh listings after successful purchase
    if (userRole === "buyer") {
      fetchOwnedCrops();
    }
  };

  const fetchOwnedCrops = async () => {
    try {
      setOwnedLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/nfts/${userAddress.toLowerCase()}`);
      if (!response.ok) throw new Error("Failed to fetch owned crops");
      const data = await response.json();

      const cropsWithMetadata = await Promise.all(
        data.map(async (crop: OwnedCrop) => {
          try {
            const tokenInfo = await getTokenInfo(crop.tokenId, crop.metadataUri);
            return { ...crop, tokenInfo };
          } catch (metadataError) {
            console.error(`Failed to fetch metadata for owned token ${crop.tokenId}:`, metadataError);
            return crop;
          }
        })
      );

      setOwnedCrops(cropsWithMetadata);
    } catch (err) {
      console.error("Failed to fetch owned crops:", err);
    } finally {
      setOwnedLoading(false);
    }
  };

  const formatPrice = (price: string) => {
    const priceNum = parseInt(price) / 1000000; // Convert from 6 decimals
    return `${priceNum.toFixed(2)} mUSD`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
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
        Loading marketplace...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ 
        display: "flex", 
        justifyContent: "center", 
        alignItems: "center", 
        height: "50vh",
        color: "#ef4444"
      }}>
        Error: {error}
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
        <h1 style={{ margin: 0, color: "#1f2937" }}>🌾 AgriChain Marketplace</h1>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <span style={{ 
            padding: "0.5rem 1rem", 
            backgroundColor: "#e0f2fe", 
            borderRadius: "20px",
            fontSize: "0.875rem",
            fontWeight: "500"
          }}>
            {userRole.charAt(0).toUpperCase() + userRole.slice(1)}
          </span>
          <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>
            {address?.slice(0, 6)}...{address?.slice(-4)}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ padding: "2rem", maxWidth: "1200px", margin: "0 auto" }}>
        <div style={{ 
          display: "flex", 
          justifyContent: "space-between", 
          alignItems: "center",
          marginBottom: "2rem"
        }}>
          <h2 style={{ margin: 0, color: "#374151" }}>Available Crops</h2>
          <button
            onClick={fetchListings}
            style={{
              padding: "0.5rem 1rem",
              backgroundColor: "#3b82f6",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer"
            }}
          >
            Refresh
          </button>
        </div>

        {listings.length === 0 ? (
          <div style={{
            textAlign: "center",
            padding: "3rem",
            backgroundColor: "white",
            borderRadius: "8px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
          }}>
            <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🌱</div>
            <h3 style={{ color: "#6b7280", marginBottom: "0.5rem" }}>No crops available</h3>
            <p style={{ color: "#9ca3af" }}>Check back later for new crop listings</p>
          </div>
        ) : (
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: "1.5rem"
          }}>
            {listings.map((listing) => (
              <div key={listing.id} style={{
                backgroundColor: "white",
                borderRadius: "12px",
                padding: "1.5rem",
                boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                border: "1px solid #e5e7eb",
                transition: "transform 0.2s, box-shadow 0.2s"
              }}>
                <div style={{ marginBottom: "1rem" }}>
                  <div style={{ 
                    fontSize: "2rem", 
                    marginBottom: "0.5rem",
                    textAlign: "center"
                  }}>
                    🌾
                  </div>
                  <h3 style={{ 
                    margin: "0 0 0.5rem 0", 
                    color: "#1f2937",
                    fontSize: "1.25rem"
                  }}>
                    {listing.tokenInfo?.name || `Crop Token #${listing.nft.tokenId}`}
                  </h3>
                  {listing.tokenInfo?.description && (
                    <p style={{ 
                      margin: "0 0 0.5rem 0", 
                      color: "#6b7280", 
                      fontSize: "0.875rem",
                      fontStyle: "italic"
                    }}>
                      {listing.tokenInfo.description}
                    </p>
                  )}
                  <p style={{ 
                    margin: 0, 
                    color: "#6b7280", 
                    fontSize: "0.875rem" 
                  }}>
                    Contract: {listing.nft.contract.slice(0, 6)}...{listing.nft.contract.slice(-4)}
                  </p>
                </div>

                <div style={{ marginBottom: "1rem" }}>
                  <div style={{ 
                    display: "flex", 
                    justifyContent: "space-between",
                    marginBottom: "0.5rem"
                  }}>
                    <span style={{ color: "#6b7280" }}>Price:</span>
                    <span style={{ fontWeight: "600", color: "#059669" }}>
                      {formatPrice(listing.price)}
                    </span>
                  </div>
                  <div style={{ 
                    display: "flex", 
                    justifyContent: "space-between",
                    marginBottom: "0.5rem"
                  }}>
                    <span style={{ color: "#6b7280" }}>Seller:</span>
                    <span style={{ fontFamily: "monospace", fontSize: "0.875rem" }}>
                      {listing.seller.slice(0, 6)}...{listing.seller.slice(-4)}
                    </span>
                  </div>
                  <div style={{ 
                    display: "flex", 
                    justifyContent: "space-between"
                  }}>
                    <span style={{ color: "#6b7280" }}>Listed:</span>
                    <span style={{ fontSize: "0.875rem" }}>
                      {formatDate(listing.createdAt)}
                    </span>
                  </div>
                </div>

                {userRole === "buyer" && (
                  <button
                    onClick={() => handleBuy(listing)}
                    style={{
                      width: "100%",
                      padding: "0.75rem",
                      backgroundColor: "#059669",
                      color: "white",
                      border: "none",
                      borderRadius: "6px",
                      fontSize: "1rem",
                      fontWeight: "500",
                      cursor: "pointer",
                      transition: "background-color 0.2s"
                    }}
                  >
                    Buy Crop
                  </button>
                )}

                {userRole === "lender" && (
                  <div style={{
                    padding: "0.75rem",
                    backgroundColor: "#fef3c7",
                    borderRadius: "6px",
                    textAlign: "center",
                    fontSize: "0.875rem",
                    color: "#92400e"
                  }}>
                    💰 Available for loan collateral
                  </div>
                )}

                {userRole === "seller" && listing.seller.toLowerCase() === address?.toLowerCase() && (
                  <div style={{
                    padding: "0.75rem",
                    backgroundColor: "#dbeafe",
                    borderRadius: "6px",
                    textAlign: "center",
                    fontSize: "0.875rem",
                    color: "#1e40af"
                  }}>
                    Your listing
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {userRole === "buyer" && (
          <div style={{ marginTop: "2.5rem" }}>
            <h2 style={{ margin: "0 0 1rem 0", color: "#374151" }}>My Purchased Crops</h2>
            {ownedLoading ? (
              <div style={{ color: "#6b7280" }}>Loading your crops...</div>
            ) : ownedCrops.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "2rem",
                  backgroundColor: "white",
                  borderRadius: "8px",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                  color: "#6b7280",
                }}
              >
                You have not purchased any crops yet.
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                  gap: "1rem",
                }}
              >
                {ownedCrops.map((crop) => (
                  <div
                    key={crop.id}
                    style={{
                      backgroundColor: "white",
                      borderRadius: "10px",
                      padding: "1rem",
                      border: "1px solid #e5e7eb",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
                    }}
                  >
                    <div style={{ fontWeight: 600, color: "#1f2937" }}>
                      {crop.tokenInfo?.name || `Crop Token #${crop.tokenId}`}
                    </div>
                    <div style={{ fontSize: "0.875rem", color: "#6b7280", marginTop: "0.35rem" }}>
                      Token ID: {crop.tokenId}
                    </div>
                    <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>
                      Contract: {crop.contract.slice(0, 6)}...{crop.contract.slice(-4)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Buy Modal */}
      {selectedListing && (
        <BuyCropModal
          listing={selectedListing}
          isOpen={showBuyModal}
          onClose={() => {
            setShowBuyModal(false);
            setSelectedListing(null);
          }}
          onSuccess={handleBuySuccess}
        />
      )}
    </div>
  );
}
