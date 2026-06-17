// src/utils/ipfs.ts
// Mock IPFS service for development - replace with real IPFS service in production

export interface CropMetadata {
  name: string;
  description: string;
  image?: string;
  video?: string;
  attributes: {
    harvestDate: string;
    weight: number;
    cropType: string;
    farmer: string;
    location?: string;
    quality?: string;
  };
}

// Mock IPFS upload function
export async function uploadFileToIPFS(file: File): Promise<string> {
  // Simulate upload delay
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Generate mock IPFS hash
  const mockHash = `Qm${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`;
  return `ipfs://${mockHash}`;
}

export async function uploadMetadataToIPFS(metadata: CropMetadata): Promise<string> {
  // Simulate upload delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Generate mock IPFS hash
  const mockHash = `Qm${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`;
  return `ipfs://${mockHash}`;
}

export async function uploadCropToIPFS(
  file: File | null,
  metadata: Omit<CropMetadata, 'image' | 'video'>
): Promise<string> {
  try {
    // Simulate upload delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // Create final metadata with file references
    const cropMetadata: CropMetadata = {
      ...metadata,
      image: file?.type.startsWith('image/') ? `ipfs://mock-image-hash` : undefined,
      video: file?.type.startsWith('video/') ? `ipfs://mock-video-hash` : undefined,
    };
    
    // Generate mock IPFS hash for metadata
    const mockHash = `Qm${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`;
    
    console.log('Mock IPFS Upload:', {
      metadata: cropMetadata,
      file: file ? { name: file.name, type: file.type, size: file.size } : null,
      ipfsUri: `ipfs://${mockHash}`
    });
    
    return `ipfs://${mockHash}`;
  } catch (error) {
    console.error('Error uploading crop to IPFS:', error);
    throw new Error('Failed to upload crop to IPFS');
  }
}

// Real IPFS implementation (commented out for now)
/*
import { Web3Storage } from 'web3.storage';

function getWeb3StorageClient() {
  const token = import.meta.env.VITE_WEB3_STORAGE_TOKEN;
  if (!token) {
    throw new Error('VITE_WEB3_STORAGE_TOKEN environment variable is required');
  }
  return new Web3Storage({ token });
}

export async function uploadFileToIPFS(file: File): Promise<string> {
  try {
    const client = getWeb3StorageClient();
    const cid = await client.put([file], {
      name: file.name,
      wrapWithDirectory: false
    });
    return `ipfs://${cid}`;
  } catch (error) {
    console.error('Error uploading file to IPFS:', error);
    throw new Error('Failed to upload file to IPFS');
  }
}

export async function uploadMetadataToIPFS(metadata: CropMetadata): Promise<string> {
  try {
    const client = getWeb3StorageClient();
    
    const metadataBlob = new Blob([JSON.stringify(metadata, null, 2)], {
      type: 'application/json'
    });
    
    const metadataFile = new File([metadataBlob], 'metadata.json', {
      type: 'application/json'
    });
    
    const cid = await client.put([metadataFile], {
      name: `crop-metadata-${Date.now()}`,
      wrapWithDirectory: false
    });
    
    return `ipfs://${cid}`;
  } catch (error) {
    console.error('Error uploading metadata to IPFS:', error);
    throw new Error('Failed to upload metadata to IPFS');
  }
}

export async function uploadCropToIPFS(
  file: File | null,
  metadata: Omit<CropMetadata, 'image' | 'video'>
): Promise<string> {
  try {
    const client = getWeb3StorageClient();
    const files: File[] = [];
    
    if (file) {
      files.push(file);
    }
    
    const cropMetadata: CropMetadata = {
      ...metadata,
      image: file?.type.startsWith('image/') ? `ipfs://placeholder` : undefined,
      video: file?.type.startsWith('video/') ? `ipfs://placeholder` : undefined,
    };
    
    const metadataBlob = new Blob([JSON.stringify(cropMetadata, null, 2)], {
      type: 'application/json'
    });
    
    const metadataFile = new File([metadataBlob], 'metadata.json', {
      type: 'application/json'
    });
    
    files.push(metadataFile);
    
    const cid = await client.put(files, {
      name: `crop-${metadata.name}-${Date.now()}`,
      wrapWithDirectory: true
    });
    
    const finalMetadata: CropMetadata = {
      ...metadata,
      image: file?.type.startsWith('image/') ? `ipfs://${cid}/${file.name}` : undefined,
      video: file?.type.startsWith('video/') ? `ipfs://${cid}/${file.name}` : undefined,
    };
    
    const finalMetadataBlob = new Blob([JSON.stringify(finalMetadata, null, 2)], {
      type: 'application/json'
    });
    
    const finalMetadataFile = new File([finalMetadataBlob], 'metadata.json', {
      type: 'application/json'
    });
    
    const finalCid = await client.put([finalMetadataFile], {
      name: `crop-metadata-${Date.now()}`,
      wrapWithDirectory: false
    });
    
    return `ipfs://${finalCid}`;
  } catch (error) {
    console.error('Error uploading crop to IPFS:', error);
    throw new Error('Failed to upload crop to IPFS');
  }
}
*/
