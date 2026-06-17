"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startIndexer = startIndexer;
exports.stopIndexer = stopIndexer;
// src/indexer.ts
const client_1 = require("@prisma/client");
const ethers_1 = require("ethers");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const prisma = new client_1.PrismaClient();
/* --------------------- ENV (top-level) --------------------- */
const RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8545";
const rawAddr = (process.env.CROP_TOKEN_ADDRESS ?? "").trim();
const marketplaceAddr = (process.env.MARKETPLACE_ADDRESS ?? "").trim();
let VALIDATED_ADDRESS = rawAddr;
let VALIDATED_MARKETPLACE_ADDRESS = marketplaceAddr;
if (rawAddr && marketplaceAddr) {
    try {
        // Try to checksum / validate; if it fails, fall back to trimmed raw values
        VALIDATED_ADDRESS = ethers_1.ethers.getAddress(rawAddr);
        VALIDATED_MARKETPLACE_ADDRESS = ethers_1.ethers.getAddress(marketplaceAddr);
        console.log("Using checksummed contract address:", VALIDATED_ADDRESS);
        console.log("Using marketplace address:", VALIDATED_MARKETPLACE_ADDRESS);
    }
    catch (err) {
        console.warn("⚠️ Contract address checksum/validation failed, falling back to raw env values:", {
            rawAddr,
            marketplaceAddr,
            error: err?.message ?? String(err),
        });
    }
}
console.log("RPC:", RPC_URL);
console.log("CROP_TOKEN_ADDRESS (raw):", rawAddr);
console.log("CROP_TOKEN_ADDRESS (validated):", VALIDATED_ADDRESS);
console.log("MARKETPLACE_ADDRESS (raw):", marketplaceAddr);
console.log("MARKETPLACE_ADDRESS (validated):", VALIDATED_MARKETPLACE_ADDRESS);
/* --------------------------- ABI (top-level) --------------------------- */
const CROP_TOKEN_ABI = [
    "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
    "event Minted(uint256 indexed tokenId, address indexed farmer, string tokenURI, uint256 weightKg, uint256 harvestDate)"
];
const MARKETPLACE_ABI = [
    "event Listed(uint256 indexed listingId, address indexed seller, address indexed nft, uint256 tokenId, uint256 price)",
    "event Cancelled(uint256 indexed listingId)",
    "event Purchased(uint256 indexed listingId, address indexed buyer, uint256 price, uint256 fee)"
];
/* --------------------------- MODULE STATE --------------------------- */
let provider = null;
let cropTokenContract = null;
let marketplaceContract = null;
let loanPoolContract = null;
let listenersRegistered = false;
/* --------------------------- HELPERS --------------------------- */
async function findUserByWallet(wallet) {
    if (!wallet)
        return null;
    const normalized = String(wallet).toLowerCase();
    return prisma.user.findUnique({ where: { walletAddress: normalized } });
}
/* --------------------------- EVENT HANDLERS --------------------------- */
async function handleMint(event) {
    try {
        console.log("🟢 handleMint event:", event.args);
        const tokenIdRaw = event.args?.tokenId ?? event.args?.[2];
        const tokenId = Number(tokenIdRaw);
        const toAddr = event.args?.to ?? event.args?.[1];
        const contractAddr = VALIDATED_ADDRESS;
        const ownerUser = await findUserByWallet(toAddr);
        if (!ownerUser) {
            console.warn(`Mint: no user found for wallet ${toAddr}. Skipping NFT creation.`);
            return;
        }
        await prisma.nFT.upsert({
            where: { tokenId_contract: { tokenId, contract: contractAddr } },
            create: {
                tokenId,
                contract: contractAddr,
                metadataUri: "",
                owner: { connect: { id: ownerUser.id } },
            },
            update: {
                owner: { connect: { id: ownerUser.id } },
            },
        });
        console.log(`✅ Mint: NFT created | tokenId=${tokenId}, owner=${ownerUser.id}, contract=${contractAddr}`);
    }
    catch (err) {
        console.error("❌ handleMint error:", err);
    }
}
async function handleTransfer(event) {
    try {
        console.log("🟡 handleTransfer event:", event.args);
        const tokenIdRaw = event.args?.tokenId ?? event.args?.[2];
        const tokenId = Number(tokenIdRaw);
        const toAddr = event.args?.to ?? event.args?.[1];
        const contractAddr = VALIDATED_ADDRESS;
        const toUser = await findUserByWallet(toAddr);
        if (!toUser) {
            console.warn(`Transfer: no user found for wallet ${toAddr}. Skipping owner update.`);
            return;
        }
        await prisma.nFT.upsert({
            where: { tokenId_contract: { tokenId, contract: contractAddr } },
            create: {
                tokenId,
                contract: contractAddr,
                metadataUri: "",
                owner: { connect: { id: toUser.id } },
            },
            update: { owner: { connect: { id: toUser.id } } },
        });
        console.log(`✅ Transfer: NFT ${tokenId} now owned by user ${toUser.id} (contract=${contractAddr})`);
    }
    catch (err) {
        console.error("❌ handleTransfer error:", err);
    }
}
async function handleLoanRequested(event) {
    try {
        console.log("🔵 handleLoanRequested event:", event.args);
        const loanId = Number(event.args?.loanId ?? event.args?.[0]);
        const borrowerAddr = event.args?.borrower ?? event.args?.[1];
        const lenderAddr = String(event.args?.lender ?? event.args?.[2] ?? "").toLowerCase();
        const principal = String(event.args?.principal ?? event.args?.[4] ?? "0");
        const interestBps = Number(event.args?.interestBps ?? event.args?.[5] ?? 0);
        const dueTs = Number(event.args?.dueTs ?? event.args?.[6] ?? 0);
        const borrowerUser = await findUserByWallet(borrowerAddr);
        if (!borrowerUser) {
            console.warn(`LoanCreated: no user for borrower ${borrowerAddr}. Skipping loan create.`);
            return;
        }
        let nftId = undefined;
        if (event.args?.tokenId) {
            const tokenId = Number(event.args.tokenId);
            const nft = await prisma.nFT.findUnique({
                where: { tokenId_contract: { tokenId, contract: VALIDATED_ADDRESS } }
            });
            if (nft)
                nftId = nft.id;
        }
        if (typeof nftId !== 'number') {
            throw new Error('nftId is required to create a Loan');
        }
        await prisma.loan.create({
            data: {
                loanId,
                borrower: { connect: { id: borrowerUser.id } },
                lender: lenderAddr || null,
                principal,
                interestBps,
                dueTs,
                status: "Active",
                nft: { connect: { id: nftId } } // ✅ use relation connect, not nftId
            }
        });
        console.log(`✅ LoanRequested: loanId=${loanId} borrower=${borrowerUser.id}`);
    }
    catch (err) {
        console.error("❌ handleLoanRequested error:", err);
    }
}
async function handleRepaid(event) {
    try {
        console.log("🟣 handleRepaid event:", event.args);
        const loanId = Number(event.args?.loanId ?? event.args?.[0]);
        await prisma.loan.update({
            where: { loanId },
            data: { status: "Repaid", repaidAt: new Date() }
        });
        console.log(`✅ Repaid: loanId=${loanId} marked as repaid`);
    }
    catch (err) {
        console.error("❌ handleRepaid error:", err);
    }
}
async function handleCollateralClaimed(event) {
    try {
        console.log("🔴 handleCollateralClaimed event:", event.args);
        const loanId = Number(event.args?.loanId ?? event.args?.[0]);
        await prisma.loan.update({
            where: { loanId },
            data: { status: "Defaulted", claimedAt: new Date() }
        });
        console.log(`⚠️ CollateralClaimed: loanId=${loanId} marked as defaulted/claimed`);
    }
    catch (err) {
        console.error("❌ handleCollateralClaimed error:", err);
    }
}
async function handleListed(event) {
    try {
        console.log("🟢 handleListed event:", event.args);
        const listingId = Number(event.args?.listingId ?? event.args?.[0]);
        const seller = String(event.args?.seller ?? event.args?.[1]);
        const nft = String(event.args?.nft ?? event.args?.[2]);
        const tokenId = Number(event.args?.tokenId ?? event.args?.[3]);
        const price = String(event.args?.price ?? event.args?.[4]);
        // Find or create the NFT record
        let nftRecord = await prisma.nFT.findFirst({
            where: { tokenId, contract: nft }
        });
        if (!nftRecord) {
            // Create NFT record if it doesn't exist
            const user = await findUserByWallet(seller);
            if (user) {
                nftRecord = await prisma.nFT.create({
                    data: {
                        tokenId,
                        contract: nft,
                        metadataUri: "", // Will be updated when we get the tokenURI
                        ownerId: user.id
                    }
                });
            }
        }
        if (nftRecord) {
            // Create the listing
            await prisma.listing.upsert({
                where: { listingId },
                create: {
                    listingId,
                    nftId: nftRecord.id,
                    seller,
                    price,
                    active: true,
                },
                update: {
                    nftId: nftRecord.id,
                    seller,
                    price,
                    active: true,
                    closedAt: null,
                },
            });
            console.log(`✅ Listed: listingId=${listingId}, tokenId=${tokenId}, price=${price}`);
        }
    }
    catch (err) {
        console.error("❌ handleListed error:", err);
    }
}
async function handleCancelled(event) {
    try {
        console.log("🟡 handleCancelled event:", event.args);
        const listingId = Number(event.args?.listingId ?? event.args?.[0]);
        await prisma.listing.updateMany({
            where: { listingId },
            data: { active: false, closedAt: new Date() }
        });
        console.log(`❌ Cancelled: listingId=${listingId}`);
    }
    catch (err) {
        console.error("❌ handleCancelled error:", err);
    }
}
async function handlePurchased(event) {
    try {
        console.log("🛒 handlePurchased event:", event.args);
        const listingId = Number(event.args?.listingId ?? event.args?.[0]);
        const buyer = String(event.args?.buyer ?? event.args?.[1]);
        const price = String(event.args?.price ?? event.args?.[2]);
        // Get the listing to find the NFT
        const listing = await prisma.listing.findUnique({
            where: { listingId },
            include: { nft: true }
        });
        if (listing) {
            // Update listing as closed
            await prisma.listing.updateMany({
                where: { listingId },
                data: { active: false, closedAt: new Date() }
            });
            // Update NFT owner
            const buyerUser = await findUserByWallet(buyer);
            if (buyerUser) {
                await prisma.nFT.update({
                    where: { id: listing.nft.id },
                    data: { ownerId: buyerUser.id }
                });
            }
            console.log(`💰 Purchased: listingId=${listingId}, buyer=${buyer}, price=${price}`);
        }
    }
    catch (err) {
        console.error("❌ handlePurchased error:", err);
    }
}
async function syncHistoricalEvents() {
    if (!provider || !cropTokenContract || !marketplaceContract)
        return;
    const latest = await provider.getBlockNumber();
    console.log(`🔄 Syncing historical events up to block ${latest}...`);
    const mintEvents = await cropTokenContract.queryFilter(cropTokenContract.filters.Minted(), 0, latest);
    for (const event of mintEvents) {
        await handleMint(event);
    }
    const transferEvents = await cropTokenContract.queryFilter(cropTokenContract.filters.Transfer(), 0, latest);
    for (const event of transferEvents) {
        await handleTransfer(event);
    }
    const listedEvents = await marketplaceContract.queryFilter(marketplaceContract.filters.Listed(), 0, latest);
    for (const event of listedEvents) {
        await handleListed(event);
    }
    const cancelledEvents = await marketplaceContract.queryFilter(marketplaceContract.filters.Cancelled(), 0, latest);
    for (const event of cancelledEvents) {
        await handleCancelled(event);
    }
    const purchasedEvents = await marketplaceContract.queryFilter(marketplaceContract.filters.Purchased(), 0, latest);
    for (const event of purchasedEvents) {
        await handlePurchased(event);
    }
    console.log("✅ Historical sync complete.");
}
/* --------------------------- START / STOP INDEXER --------------------------- */
/**
 * startIndexer: initializes provider, contract and registers listeners.
 * Returns a Promise that resolves when initialization is complete.
 */
async function startIndexer(loanPoolAddress) {
    if (listenersRegistered) {
        console.warn("Indexer already started.");
        return;
    }
    if (!rawAddr || !marketplaceAddr) {
        throw new Error("CROP_TOKEN_ADDRESS and MARKETPLACE_ADDRESS must be set to start the indexer");
    }
    // create provider
    provider = new ethers_1.ethers.JsonRpcProvider(RPC_URL);
    // verify connectivity
    try {
        const block = await provider.getBlockNumber();
        console.log("✅ Provider connected — latest block:", block);
    }
    catch (err) {
        console.error("❌ Provider connection failed:", err);
        throw err;
    }
    // create contracts
    cropTokenContract = new ethers_1.ethers.Contract(VALIDATED_ADDRESS, CROP_TOKEN_ABI, provider);
    marketplaceContract = new ethers_1.ethers.Contract(VALIDATED_MARKETPLACE_ADDRESS, MARKETPLACE_ABI, provider);
    console.log("DEBUG: contract created with VALIDATED_ADDRESS ->", VALIDATED_ADDRESS);
    console.log("DEBUG: marketplace contract created with VALIDATED_MARKETPLACE_ADDRESS ->", VALIDATED_MARKETPLACE_ADDRESS);
    await syncHistoricalEvents();
    // register listeners
    cropTokenContract.on("Minted", async (...args) => await handleMint(args.pop()));
    cropTokenContract.on("Transfer", async (...args) => await handleTransfer(args.pop()));
    // marketplace listeners
    marketplaceContract.on("Listed", async (...args) => await handleListed(args.pop()));
    marketplaceContract.on("Cancelled", async (...args) => await handleCancelled(args.pop()));
    marketplaceContract.on("Purchased", async (...args) => await handlePurchased(args.pop()));
    if (loanPoolAddress) {
        const LOANPOOL_ABI = [
            "event LoanRequested(uint256 indexed loanId, address indexed borrower, address indexed lender, uint256 tokenId, uint256 principal, uint256 interestBps, uint256 dueTs)",
            "event Repaid(uint256 indexed loanId, uint256 repayAmount)",
            "event CollateralClaimed(uint256 indexed loanId)"
        ];
        loanPoolContract = new ethers_1.ethers.Contract(loanPoolAddress, LOANPOOL_ABI, provider);
        loanPoolContract.on("LoanRequested", async (...args) => await handleLoanRequested(args.pop()));
        loanPoolContract.on("Repaid", async (...args) => await handleRepaid(args.pop()));
        loanPoolContract.on("CollateralClaimed", async (...args) => await handleCollateralClaimed(args.pop()));
    }
    listenersRegistered = true;
    console.log("🔔 Event listeners registered and active.");
}
/**
 * stopIndexer: removes listeners and disconnects Prisma.
 */
async function stopIndexer() {
    try {
        if (cropTokenContract) {
            cropTokenContract.removeAllListeners();
        }
        if (marketplaceContract) {
            marketplaceContract.removeAllListeners();
        }
        if (loanPoolContract) {
            loanPoolContract.removeAllListeners();
        }
        listenersRegistered = false;
        cropTokenContract = null;
        marketplaceContract = null;
        loanPoolContract = null;
        provider = null;
        console.log("Listeners removed and indexer runtime state reset.");
    }
    catch (err) {
        console.error("Error while removing listeners:", err);
    }
    try {
        await prisma.$disconnect();
        console.log("Prisma disconnected.");
    }
    catch (err) {
        console.error("Error while disconnecting Prisma:", err);
    }
}
/* --------------------------- PROCESS SIGNALS --------------------------- */
// keep graceful shutdown for cases where indexer runs standalone
process.on("SIGINT", async () => {
    console.log("\n🛑 SIGINT received — shutting down indexer...");
    await stopIndexer();
    process.exit(0);
});
process.on("SIGTERM", async () => {
    console.log("\n🛑 SIGTERM received — shutting down indexer...");
    await stopIndexer();
    process.exit(0);
});
process.on("unhandledRejection", (r) => console.error("UnhandledRejection:", r));
process.on("uncaughtException", async (e) => {
    console.error("UncaughtException:", e);
    await stopIndexer();
    process.exit(1);
});
