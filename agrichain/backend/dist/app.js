"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSimpleRateLimiter = createSimpleRateLimiter;
exports.asyncHandler = asyncHandler;
exports.validateJsonPayload = validateJsonPayload;
exports.serializeLoan = serializeLoan;
exports.registerUser = registerUser;
exports.loginUser = loginUser;
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const VALID_ROLES = new Set(["farmer", "lender", "buyer"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EVM_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;
function createSimpleRateLimiter(maxRequests, windowMs) {
    const hits = new Map();
    return (req, res, next) => {
        const key = String(req.ip || req.headers["x-forwarded-for"] || "unknown");
        const now = Date.now();
        const current = hits.get(key);
        if (!current || now > current.resetAt) {
            hits.set(key, { count: 1, resetAt: now + windowMs });
            return next();
        }
        if (current.count >= maxRequests) {
            return res.status(429).json({ error: "Too many requests. Please try again shortly." });
        }
        current.count += 1;
        hits.set(key, current);
        return next();
    };
}
function asyncHandler(fn) {
    return (req, res, next) => {
        fn(req, res, next).catch(next);
    };
}
function validateJsonPayload(contentType, body) {
    if (!String(contentType || "").includes("application/json")) {
        return { ok: false, status: 415, error: "Content-Type must be application/json" };
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return { ok: false, status: 400, error: "Invalid JSON body" };
    }
    return { ok: true };
}
function serializeLoan(loan) {
    return {
        ...loan,
        borrower: loan.borrower?.walletAddress ?? loan.borrowerId,
        tokenId: loan.nft?.tokenId ?? null,
    };
}
async function registerUser(prisma, payload) {
    const { name, email, password, role, walletAddress } = payload ?? {};
    if (typeof email !== "string" || !EMAIL_REGEX.test(email)) {
        return { status: 400, body: { error: "Invalid email" } };
    }
    if (typeof password !== "string" || password.length < 6) {
        return { status: 400, body: { error: "Password must be at least 6 characters" } };
    }
    if (typeof role !== "string" || !VALID_ROLES.has(role)) {
        return { status: 400, body: { error: "Invalid role" } };
    }
    if (walletAddress != null && (typeof walletAddress !== "string" || !EVM_ADDRESS_REGEX.test(walletAddress))) {
        return { status: 400, body: { error: "Invalid wallet address" } };
    }
    const normalizedWallet = typeof walletAddress === "string" ? walletAddress.toLowerCase() : null;
    const normalizedEmail = email.toLowerCase();
    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser)
        return { status: 400, body: { error: "User already exists" } };
    if (normalizedWallet) {
        const existingWalletUser = await prisma.user.findUnique({ where: { walletAddress: normalizedWallet } });
        if (existingWalletUser)
            return { status: 400, body: { error: "Wallet already registered" } };
    }
    const passwordHash = await bcryptjs_1.default.hash(password, 10);
    const user = await prisma.user.create({
        data: {
            name,
            email: normalizedEmail,
            password: passwordHash,
            role,
            walletAddress: normalizedWallet,
        },
    });
    const { password: _, ...userWithoutPassword } = user;
    return { status: 200, body: { ...userWithoutPassword, isAuthenticated: true } };
}
async function loginUser(prisma, payload) {
    const { email, password } = payload ?? {};
    if (typeof email !== "string" || !EMAIL_REGEX.test(email) || typeof password !== "string") {
        return { status: 401, body: { error: "Invalid credentials" } };
    }
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
        return { status: 401, body: { error: "Invalid credentials" } };
    }
    const isStoredHash = user.password.startsWith("$2");
    const isValidPassword = isStoredHash
        ? await bcryptjs_1.default.compare(password, user.password)
        : user.password === password;
    if (!isStoredHash && isValidPassword) {
        const passwordHash = await bcryptjs_1.default.hash(password, 10);
        await prisma.user.update({
            where: { id: user.id },
            data: { password: passwordHash },
        });
    }
    if (!isValidPassword) {
        return { status: 401, body: { error: "Invalid credentials" } };
    }
    const { password: _, ...userWithoutPassword } = user;
    return { status: 200, body: { ...userWithoutPassword, isAuthenticated: true } };
}
function createApp(prisma) {
    const app = (0, express_1.default)();
    const authRateLimit = createSimpleRateLimiter(30, 60_000);
    app.use((0, cors_1.default)({
        origin: ["http://localhost:5173", "http://localhost:5174"],
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: false,
    }));
    app.use(express_1.default.json({ limit: "100kb" }));
    function requireJsonObjectBody(req, res, next) {
        const result = validateJsonPayload(String(req.headers["content-type"] || ""), req.body);
        if (!result.ok) {
            return res.status(result.status).json({ error: result.error });
        }
        return next();
    }
    app.get("/health", (req, res) => res.json({ ok: true }));
    app.use("/api/auth", authRateLimit);
    app.use("/api/auth", requireJsonObjectBody);
    app.post("/api/auth/register", asyncHandler(async (req, res) => {
        try {
            const result = await registerUser(prisma, req.body);
            res.status(result.status).json(result.body);
        }
        catch (error) {
            console.error("Registration error:", error);
            res.status(500).json({ error: "Registration failed" });
        }
    }));
    app.post("/api/auth/login", asyncHandler(async (req, res) => {
        try {
            const result = await loginUser(prisma, req.body);
            res.status(result.status).json(result.body);
        }
        catch (error) {
            console.error("Login error:", error);
            res.status(500).json({ error: "Login failed" });
        }
    }));
    app.get("/api/listings", asyncHandler(async (req, res) => {
        const listings = await prisma.listing.findMany({
            where: { active: true },
            include: { nft: true },
            orderBy: { createdAt: "desc" },
        });
        res.json(listings);
    }));
    app.get("/api/nfts/:wallet", asyncHandler(async (req, res) => {
        const wallet = (req.params.wallet || "").toLowerCase();
        if (!wallet || !EVM_ADDRESS_REGEX.test(wallet))
            return res.json([]);
        const user = await prisma.user.findUnique({
            where: { walletAddress: wallet },
            select: { id: true },
        });
        if (!user)
            return res.json([]);
        const nfts = await prisma.nFT.findMany({
            where: { ownerId: user.id },
            orderBy: { id: "desc" },
        });
        res.json(nfts);
    }));
    app.get("/api/loans/:wallet", asyncHandler(async (req, res) => {
        const wallet = (req.params.wallet || "").toLowerCase();
        if (!wallet || !EVM_ADDRESS_REGEX.test(wallet))
            return res.json([]);
        const user = await prisma.user.findUnique({
            where: { walletAddress: wallet },
            select: { id: true },
        });
        const loans = await prisma.loan.findMany({
            where: {
                OR: [...(user ? [{ borrowerId: user.id }] : []), { lender: wallet }],
            },
            include: {
                nft: true,
                borrower: { select: { walletAddress: true } },
            },
            orderBy: { id: "desc" },
        });
        res.json(loans.map(serializeLoan));
    }));
    app.get("/api/loans", asyncHandler(async (req, res) => {
        const loans = await prisma.loan.findMany({
            include: {
                nft: true,
                borrower: { select: { walletAddress: true } },
            },
            orderBy: { id: "desc" },
        });
        res.json(loans.map(serializeLoan));
    }));
    app.post("/api/admin/pin-metadata", requireJsonObjectBody, asyncHandler(async (req, res) => {
        const { metadata } = req.body;
        if (!metadata)
            return res.status(400).json({ error: "metadata required" });
        const { pinJSON } = await Promise.resolve().then(() => __importStar(require("./ipfs")));
        const cid = await pinJSON(metadata);
        res.json({ uri: cid });
    }));
    app.use((req, res) => {
        res.status(404).json({ error: "Not found" });
    });
    app.use((err, req, res, next) => {
        console.error("Unhandled app error:", err);
        if (res.headersSent)
            return next(err);
        res.status(500).json({ error: "Internal server error" });
    });
    return app;
}
