"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const pino_1 = __importDefault(require("pino"));
const client_1 = require("@prisma/client");
const config_1 = require("./config");
const indexer_1 = require("./indexer");
const app_1 = require("./app");
const server_utils_1 = require("./server-utils");
const log = (0, pino_1.default)({
    level: "info",
    transport: {
        target: "pino-pretty",
        options: {
            colorize: true,
            translateTime: "HH:MM:ss",
            ignore: "pid,hostname",
        },
    },
});
const prisma = new client_1.PrismaClient();
const app = (0, app_1.createApp)(prisma);
function listenOnPort(port) {
    return new Promise((resolve, reject) => {
        const server = app.listen(port);
        server.once("listening", () => resolve(server));
        server.once("error", reject);
    });
}
async function startServer() {
    const { port: activePort } = await (0, server_utils_1.listenWithPortFallback)({
        startPort: config_1.PORT,
        maxPortOffset: 10,
        listen: listenOnPort,
        warn: (message) => log.warn(message),
    });
    log.info(`Server started on ${activePort}`);
    (0, indexer_1.startIndexer)(process.env.LOAN_POOL_ADDRESS).catch((err) => {
        log.error("Indexer failed to start (blockchain not available):", err.message);
        log.info("Server will continue running without blockchain indexer");
    });
}
startServer().catch((err) => {
    log.error(`Failed to start server: ${err?.message ?? err}`);
    process.exit(1);
});
