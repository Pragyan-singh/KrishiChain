"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const server_utils_1 = require("../server-utils");
(0, node_test_1.default)("listenWithPortFallback uses initial port when available", async () => {
    const calls = [];
    const out = await (0, server_utils_1.listenWithPortFallback)({
        startPort: 4000,
        maxPortOffset: 3,
        listen: async (port) => {
            calls.push(port);
            return "server";
        },
    });
    strict_1.default.equal(out.port, 4000);
    strict_1.default.equal(out.resource, "server");
    strict_1.default.deepEqual(calls, [4000]);
});
(0, node_test_1.default)("listenWithPortFallback retries on EADDRINUSE", async () => {
    const calls = [];
    const warnings = [];
    const out = await (0, server_utils_1.listenWithPortFallback)({
        startPort: 4000,
        maxPortOffset: 3,
        listen: async (port) => {
            calls.push(port);
            if (port < 4002) {
                const err = new Error("in use");
                err.code = "EADDRINUSE";
                throw err;
            }
            return "server";
        },
        warn: (message) => warnings.push(message),
    });
    strict_1.default.equal(out.port, 4002);
    strict_1.default.deepEqual(calls, [4000, 4001, 4002]);
    strict_1.default.equal(warnings.length, 2);
});
(0, node_test_1.default)("listenWithPortFallback throws non-EADDRINUSE errors immediately", async () => {
    await strict_1.default.rejects((0, server_utils_1.listenWithPortFallback)({
        startPort: 4000,
        maxPortOffset: 3,
        listen: async () => {
            const err = new Error("permission");
            err.code = "EPERM";
            throw err;
        },
    }), (err) => err?.code === "EPERM");
});
(0, node_test_1.default)("listenWithPortFallback throws when all candidate ports are busy", async () => {
    await strict_1.default.rejects((0, server_utils_1.listenWithPortFallback)({
        startPort: 4000,
        maxPortOffset: 1,
        listen: async () => {
            const err = new Error("in use");
            err.code = "EADDRINUSE";
            throw err;
        },
    }), (err) => err?.code === "EADDRINUSE");
});
