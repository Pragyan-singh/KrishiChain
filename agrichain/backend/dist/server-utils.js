"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listenWithPortFallback = listenWithPortFallback;
async function listenWithPortFallback({ startPort, maxPortOffset, listen, warn, }) {
    for (let offset = 0; offset <= maxPortOffset; offset += 1) {
        const candidatePort = startPort + offset;
        try {
            const resource = await listen(candidatePort);
            return { port: candidatePort, resource };
        }
        catch (err) {
            if (err?.code !== "EADDRINUSE" || offset === maxPortOffset) {
                throw err;
            }
            warn?.(`Port ${candidatePort} is already in use. Trying ${candidatePort + 1}...`);
        }
    }
    throw new Error("Unable to start server");
}
