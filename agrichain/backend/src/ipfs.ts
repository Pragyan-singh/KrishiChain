import { Web3Storage, File } from 'web3.storage';
import fs from 'fs';
import path from 'path';
import { WEB3STORAGE_API_KEY } from './config';
const client = new Web3Storage({ token: WEB3STORAGE_API_KEY! });

export async function pinJSON(json: object): Promise<string> {
  const blob = new Blob([JSON.stringify(json)], { type: 'application/json' });
  const files = [new File([await blob.arrayBuffer()], 'metadata.json')];
  const cid = await client.put(files);
  return `ipfs://${cid}/metadata.json`;
}

export async function pinFile(filePath: string): Promise<string> {
  const content = fs.readFileSync(filePath);
  const name = path.basename(filePath);
  const files = [new File([content], name)];
  const cid = await client.put(files);
  return `ipfs://${cid}/${name}`;
}
