import dotenv from 'dotenv';
dotenv.config();
export const RPC_URL = process.env.RPC_URL!;
export const CONTRACTS_JSON_PATH = process.env.CONTRACTS_JSON_PATH || '../addresses.localhost.json';
export const PORT = Number(process.env.PORT || 4000);
export const DATABASE_URL = process.env.DATABASE_URL!;
export const WEB3STORAGE_API_KEY = process.env.WEB3STORAGE_API_KEY;
