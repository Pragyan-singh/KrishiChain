import test from "node:test";
import assert from "node:assert/strict";
import {
  asyncHandler,
  createSimpleRateLimiter,
  loginUser,
  registerUser,
  serializeLoan,
  validateJsonPayload,
} from "../app";

function createMockPrisma() {
  let createdUserPayload: any = null;
  let updatedUserPayload: any = null;

  return {
    prisma: {
      user: {
        async findUnique(args: any) {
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
        async create(args: any) {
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
        async update(args: any) {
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

test("registerUser hashes password and normalizes wallet", async () => {
  const { prisma, getCreatedUserPayload } = createMockPrisma();
  const res = await registerUser(prisma as any, {
    name: "New User",
    email: "new@example.com",
    password: "password123",
    role: "buyer",
    walletAddress: "0x1111111111111111111111111111111111111111",
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.email, "new@example.com");
  assert.equal(res.body.password, undefined);

  const created = getCreatedUserPayload();
  assert.notEqual(created.password, "password123");
  assert.equal(created.walletAddress, "0x1111111111111111111111111111111111111111");
});

test("registerUser rejects invalid role and wallet", async () => {
  const { prisma } = createMockPrisma();
  const roleRes = await registerUser(prisma as any, {
    name: "Bad Role",
    email: "role@example.com",
    password: "password123",
    role: "admin",
    walletAddress: "0x1111111111111111111111111111111111111111",
  });
  assert.equal(roleRes.status, 400);
  assert.equal(roleRes.body.error, "Invalid role");

  const walletRes = await registerUser(prisma as any, {
    name: "Bad Wallet",
    email: "wallet@example.com",
    password: "password123",
    role: "buyer",
    walletAddress: "0xbad",
  });
  assert.equal(walletRes.status, 400);
  assert.equal(walletRes.body.error, "Invalid wallet address");
});

test("registerUser rejects duplicate wallet", async () => {
  const { prisma } = createMockPrisma();
  const res = await registerUser(prisma as any, {
    name: "Dup Wallet",
    email: "dupwallet@example.com",
    password: "password123",
    role: "buyer",
    walletAddress: "0x2222222222222222222222222222222222222222",
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, "Wallet already registered");
});

test("loginUser migrates plaintext password to hash on successful login", async () => {
  const { prisma, getUpdatedUserPayload } = createMockPrisma();
  const res = await loginUser(prisma as any, {
    email: "existing@example.com",
    password: "password123",
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.email, "existing@example.com");
  assert.equal(res.body.password, undefined);
  assert.ok(getUpdatedUserPayload()?.password?.startsWith("$2"));
});

test("loginUser accepts hashed password", async () => {
  const { prisma } = createMockPrisma();
  const res = await loginUser(prisma as any, {
    email: "hashed@example.com",
    password: "password123",
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.email, "hashed@example.com");
});

test("serializeLoan normalizes borrower and tokenId", () => {
  const loan = {
    borrowerId: "user-id",
    borrower: { walletAddress: "0xbuyer" },
    nft: { tokenId: 9 },
  };
  const out = serializeLoan(loan);
  assert.equal(out.borrower, "0xbuyer");
  assert.equal(out.tokenId, 9);
});

test("createSimpleRateLimiter blocks requests above limit", () => {
  const limiter = createSimpleRateLimiter(2, 60_000);
  const req: any = { ip: "127.0.0.1", headers: {} };
  const makeRes = () => {
    const state: any = { statusCode: 200, body: null };
    return {
      state,
      status(code: number) {
        state.statusCode = code;
        return this;
      },
      json(body: any) {
        state.body = body;
        return this;
      },
    };
  };

  let nextCalls = 0;
  limiter(req, makeRes(), () => { nextCalls += 1; });
  limiter(req, makeRes(), () => { nextCalls += 1; });
  assert.equal(nextCalls, 2);

  const blockedRes = makeRes();
  limiter(req, blockedRes as any, () => { nextCalls += 1; });
  assert.equal(blockedRes.state.statusCode, 429);
  assert.equal(blockedRes.state.body.error, "Too many requests. Please try again shortly.");
});

test("validateJsonPayload enforces JSON content-type and object body", () => {
  const badType = validateJsonPayload("text/plain", { ok: true });
  assert.equal(badType.ok, false);
  assert.equal((badType as any).status, 415);

  const badBody = validateJsonPayload("application/json", []);
  assert.equal(badBody.ok, false);
  assert.equal((badBody as any).status, 400);

  const good = validateJsonPayload("application/json; charset=utf-8", { a: 1 });
  assert.equal(good.ok, true);
});

test("asyncHandler forwards async errors to next", async () => {
  const expected = new Error("boom");
  const wrapped = asyncHandler(async () => {
    throw expected;
  });

  await new Promise<void>((resolve, reject) => {
    wrapped({}, {}, (err: unknown) => {
      try {
        assert.equal(err, expected);
        resolve();
      } catch (e) {
        reject(e);
      }
    });
  });
});
