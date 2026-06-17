"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WEB3STORAGE_API_KEY = exports.DATABASE_URL = exports.PORT = exports.CONTRACTS_JSON_PATH = exports.RPC_URL = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.RPC_URL = process.env.RPC_URL;
exports.CONTRACTS_JSON_PATH = process.env.CONTRACTS_JSON_PATH || '../addresses.localhost.json';
exports.PORT = Number(process.env.PORT || 4000);
exports.DATABASE_URL = process.env.DATABASE_URL;
exports.WEB3STORAGE_API_KEY = process.env.WEB3STORAGE_API_KEY;
