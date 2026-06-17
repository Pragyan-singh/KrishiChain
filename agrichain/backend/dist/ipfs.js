"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.pinJSON = pinJSON;
exports.pinFile = pinFile;
const web3_storage_1 = require("web3.storage");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const config_1 = require("./config");
const client = new web3_storage_1.Web3Storage({ token: config_1.WEB3STORAGE_API_KEY });
async function pinJSON(json) {
    const blob = new Blob([JSON.stringify(json)], { type: 'application/json' });
    const files = [new web3_storage_1.File([await blob.arrayBuffer()], 'metadata.json')];
    const cid = await client.put(files);
    return `ipfs://${cid}/metadata.json`;
}
async function pinFile(filePath) {
    const content = fs_1.default.readFileSync(filePath);
    const name = path_1.default.basename(filePath);
    const files = [new web3_storage_1.File([content], name)];
    const cid = await client.put(files);
    return `ipfs://${cid}/${name}`;
}
