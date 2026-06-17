import test from "node:test";
import assert from "node:assert/strict";
import { listenWithPortFallback } from "../server-utils";

test("listenWithPortFallback uses initial port when available", async () => {
  const calls: number[] = [];
  const out = await listenWithPortFallback({
    startPort: 4000,
    maxPortOffset: 3,
    listen: async (port) => {
      calls.push(port);
      return "server";
    },
  });

  assert.equal(out.port, 4000);
  assert.equal(out.resource, "server");
  assert.deepEqual(calls, [4000]);
});

test("listenWithPortFallback retries on EADDRINUSE", async () => {
  const calls: number[] = [];
  const warnings: string[] = [];
  const out = await listenWithPortFallback({
    startPort: 4000,
    maxPortOffset: 3,
    listen: async (port) => {
      calls.push(port);
      if (port < 4002) {
        const err = new Error("in use") as NodeJS.ErrnoException;
        err.code = "EADDRINUSE";
        throw err;
      }
      return "server";
    },
    warn: (message) => warnings.push(message),
  });

  assert.equal(out.port, 4002);
  assert.deepEqual(calls, [4000, 4001, 4002]);
  assert.equal(warnings.length, 2);
});

test("listenWithPortFallback throws non-EADDRINUSE errors immediately", async () => {
  await assert.rejects(
    listenWithPortFallback({
      startPort: 4000,
      maxPortOffset: 3,
      listen: async () => {
        const err = new Error("permission") as NodeJS.ErrnoException;
        err.code = "EPERM";
        throw err;
      },
    }),
    (err: any) => err?.code === "EPERM"
  );
});

test("listenWithPortFallback throws when all candidate ports are busy", async () => {
  await assert.rejects(
    listenWithPortFallback({
      startPort: 4000,
      maxPortOffset: 1,
      listen: async () => {
        const err = new Error("in use") as NodeJS.ErrnoException;
        err.code = "EADDRINUSE";
        throw err;
      },
    }),
    (err: any) => err?.code === "EADDRINUSE"
  );
});
