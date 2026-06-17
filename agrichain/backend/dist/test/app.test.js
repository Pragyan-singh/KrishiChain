"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const app_1 = require("../app");
function createMockPrisma() {
    let createdUserPayload = null;
    let updatedUserPayload = null;
    return {
        prisma: {
            user: {
                async findUnique(args) {
                    const where = args?.where ?? {};
                    if (where.email === "existing@example.com") {
                        return {
                            id: "user-existing",
                            email: "existing@example.com",
                            password: "password123",
                            walletAddress: "0xabc",
                            role: "buyer",
                        };
                    }
                    if (where.walletAddress === "0x2222222222222222222222222222222222222222") {
                        return {
                            id: "wallet-existing",
                            email: "wallet@example.com",
                            password: "password123",
                            walletAddress: "0x2222222222222222222222222222222222222222",
                            role: "farmer",
                        };
                    }
                    if (where.email === "hashed@example.com") {
                        return {
                            id: "user-hashed",
                            email: "hashed@example.com",
                            password: "$2b$10$eEqKuwAKWWvd/gArFX6rMudbO7uqEIFKQ7JCu7JJk.xTk8xehZdNW", // password123
                            walletAddress: "0xdef",
                            role: "buyer",
                        };
                    }
                    return null;
                },
                async create(args) {
                    createdUserPayload = args.data;
                    return {
                        id: "user-new",
                        email: args.data.email,
                        name: args.data.name,
                        role: args.data.role,
                        walletAddress: args.data.walletAddress,
                        password: args.data.password,
                    };
                },
                async update(args) {
                    updatedUserPayload = args.data;
                    return {};
                },
            },
            listing: { async findMany() { return []; } },
            nFT: { async findMany() { return []; } },
            loan: { async findMany() { return []; } },
        },
        getCreatedUserPayload: () => createdUserPayload,
        getUpdatedUserPayload: () => updatedUserPayload,
    };
}
(0, node_test_1.default)("registerUser hashes password and normalizes wallet", async () => {
    const { prisma, getCreatedUserPayload } = createMockPrisma();
    const res = await (0, app_1.registerUser)(prisma, {
        name: "New User",
        email: "new@example.com",
        password: "password123",
        role: "buyer",
        walletAddress: "0x1111111111111111111111111111111111111111",
    });
    strict_1.default.equal(res.status, 200);
    strict_1.default.equal(res.body.email, "new@example.com");
    strict_1.default.equal(res.body.password, undefined);
    const created = getCreatedUserPayload();
    strict_1.default.notEqual(created.password, "password123");
    strict_1.default.equal(created.walletAddress, "0x1111111111111111111111111111111111111111");
});
(0, node_test_1.default)("registerUser rejects invalid role and wallet", async () => {
    const { prisma } = createMockPrisma();
    const roleRes = await (0, app_1.registerUser)(prisma, {
        name: "Bad Role",
        email: "role@example.com",
        password: "password123",
        role: "admin",
        walletAddress: "0x1111111111111111111111111111111111111111",
    });
    strict_1.default.equal(roleRes.status, 400);
    strict_1.default.equal(roleRes.body.error, "Invalid role");
    const walletRes = await (0, app_1.registerUser)(prisma, {
        name: "Bad Wallet",
        email: "wallet@example.com",
        password: "password123",
        role: "buyer",
        walletAddress: "0xbad",
    });
    strict_1.default.equal(walletRes.status, 400);
    strict_1.default.equal(walletRes.body.error, "Invalid wallet address");
});
(0, node_test_1.default)("registerUser rejects duplicate wallet", async () => {
    const { prisma } = createMockPrisma();
    const res = await (0, app_1.registerUser)(prisma, {
        name: "Dup Wallet",
        email: "dupwallet@example.com",
        password: "password123",
        role: "buyer",
        walletAddress: "0x2222222222222222222222222222222222222222",
    });
    strict_1.default.equal(res.status, 400);
    strict_1.default.equal(res.body.error, "Wallet already registered");
});
(0, node_test_1.default)("loginUser migrates plaintext password to hash on successful login", async () => {
    const { prisma, getUpdatedUserPayload } = createMockPrisma();
    const res = await (0, app_1.loginUser)(prisma, {
        email: "existing@example.com",
        password: "password123",
    });
    strict_1.default.equal(res.status, 200);
    strict_1.default.equal(res.body.email, "existing@example.com");
    strict_1.default.equal(res.body.password, undefined);
    strict_1.default.ok(getUpdatedUserPayload()?.password?.startsWith("$2"));
});
(0, node_test_1.default)("loginUser accepts hashed password", async () => {
    const { prisma } = createMockPrisma();
    const res = await (0, app_1.loginUser)(prisma, {
        email: "hashed@example.com",
        password: "password123",
    });
    strict_1.default.equal(res.status, 200);
    strict_1.default.equal(res.body.email, "hashed@example.com");
});
(0, node_test_1.default)("serializeLoan normalizes borrower and tokenId", () => {
    const loan = {
        borrowerId: "user-id",
        borrower: { walletAddress: "0xbuyer" },
        nft: { tokenId: 9 },
    };
    const out = (0, app_1.serializeLoan)(loan);
    strict_1.default.equal(out.borrower, "0xbuyer");
    strict_1.default.equal(out.tokenId, 9);
});
(0, node_test_1.default)("createSimpleRateLimiter blocks requests above limit", () => {
    const limiter = (0, app_1.createSimpleRateLimiter)(2, 60_000);
    const req = { ip: "127.0.0.1", headers: {} };
    const makeRes = () => {
        const state = { statusCode: 200, body: null };
        return {
            state,
            status(code) {
                state.statusCode = code;
                return this;
            },
            json(body) {
                state.body = body;
                return this;
            },
        };
    };
    let nextCalls = 0;
    limiter(req, makeRes(), () => { nextCalls += 1; });
    limiter(req, makeRes(), () => { nextCalls += 1; });
    strict_1.default.equal(nextCalls, 2);
    const blockedRes = makeRes();
    limiter(req, blockedRes, () => { nextCalls += 1; });
    strict_1.default.equal(blockedRes.state.statusCode, 429);
    strict_1.default.equal(blockedRes.state.body.error, "Too many requests. Please try again shortly.");
});
(0, node_test_1.default)("validateJsonPayload enforces JSON content-type and object body", () => {
    const badType = (0, app_1.validateJsonPayload)("text/plain", { ok: true });
    strict_1.default.equal(badType.ok, false);
    strict_1.default.equal(badType.status, 415);
    const badBody = (0, app_1.validateJsonPayload)("application/json", []);
    strict_1.default.equal(badBody.ok, false);
    strict_1.default.equal(badBody.status, 400);
    const good = (0, app_1.validateJsonPayload)("application/json; charset=utf-8", { a: 1 });
    strict_1.default.equal(good.ok, true);
});
(0, node_test_1.default)("asyncHandler forwards async errors to next", async () => {
    const expected = new Error("boom");
    const wrapped = (0, app_1.asyncHandler)(async () => {
        throw expected;
    });
    await new Promise((resolve, reject) => {
        wrapped({}, {}, (err) => {
            try {
                strict_1.default.equal(err, expected);
                resolve();
            }
            catch (e) {
                reject(e);
            }
        });
    });
});
