// Utility functions for fetching and handling token metadata

export interface TokenMetadata {
  name: string;
  description: string;
  image?: string;
  video?: string;
  cropType?: string;
  weightKg?: number;
  harvestDate?: number;
  location?: string;
  farmer?: string;
}

export interface TokenInfo {
  tokenId: number;
  name: string;
  description: string;
  image?: string;
  video?: string;
  metadata?: TokenMetadata;
}

/**
 * Fetch token metadata from IPFS URI
 */
export async function fetchTokenMetadata(tokenURI: string): Promise<TokenMetadata | null> {
  try {
    // Handle IPFS URIs
    let metadataUrl = tokenURI;
    if (tokenURI.startsWith('ipfs://')) {
      metadataUrl = tokenURI.replace('ipfs://', 'https://ipfs.io/ipfs/');
    }
    
    const response = await fetch(metadataUrl);
    if (!response.ok) {
      console.warn(`Failed to fetch metadata from ${metadataUrl}: ${response.status}`);
      return null;
    }
    
    const metadata = await response.json();
    return metadata as TokenMetadata;
  } catch (error) {
    console.error('Error fetching token metadata:', error);
    return null;
  }
}

/**
 * Get token info with metadata for a given tokenId and tokenURI
 */
export async function getTokenInfo(tokenId: number, tokenURI: string): Promise<TokenInfo> {
  const metadata = await fetchTokenMetadata(tokenURI);
  
  return {
    tokenId,
    name: metadata?.name || `Crop Token #${tokenId}`,
    description: metadata?.description || 'No description available',
    image: metadata?.image,
    video: metadata?.video,
    metadata
  };
}

/**
 * Format harvest date for display
 */
export function formatHarvestDate(harvestDate: number): string {
  const date = new Date(harvestDate * 1000); // Convert from Unix timestamp
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

/**
 * Format weight for display
 */
export function formatWeight(weightKg: number): string {
  if (weightKg >= 1000) {
    return `${(weightKg / 1000).toFixed(1)} tons`;
  }
  return `${weightKg} kg`;
}
