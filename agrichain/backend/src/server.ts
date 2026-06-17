import pino from "pino";
import { PrismaClient } from "@prisma/client";
import type { Server } from "node:http";
import { PORT } from "./config";
import { startIndexer } from "./indexer";
import { createApp } from "./app";
import { listenWithPortFallback } from "./server-utils";

const log = pino({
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

const prisma = new PrismaClient();
const app = createApp(prisma);

function listenOnPort(port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = app.listen(port);
    server.once("listening", () => resolve(server));
    server.once("error", reject);
  });
}

async function startServer() {
  const { port: activePort } = await listenWithPortFallback({
    startPort: PORT,
    maxPortOffset: 10,
    listen: listenOnPort,
    warn: (message) => log.warn(message),
  });

  log.info(`Server started on ${activePort}`);
  startIndexer(process.env.LOAN_POOL_ADDRESS).catch((err) => {
    log.error("Indexer failed to start (blockchain not available):", err.message);
    log.info("Server will continue running without blockchain indexer");
  });
}

startServer().catch((err: any) => {
  log.error(`Failed to start server: ${err?.message ?? err}`);
  process.exit(1);
});
