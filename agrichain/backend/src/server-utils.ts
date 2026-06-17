type ListenResult<T> = {
  port: number;
  resource: T;
};

type PortFallbackParams<T> = {
  startPort: number;
  maxPortOffset: number;
  listen: (port: number) => Promise<T>;
  warn?: (message: string) => void;
};

export async function listenWithPortFallback<T>({
  startPort,
  maxPortOffset,
  listen,
  warn,
}: PortFallbackParams<T>): Promise<ListenResult<T>> {
  for (let offset = 0; offset <= maxPortOffset; offset += 1) {
    const candidatePort = startPort + offset;
    try {
      const resource = await listen(candidatePort);
      return { port: candidatePort, resource };
    } catch (err: any) {
      if (err?.code !== "EADDRINUSE" || offset === maxPortOffset) {
        throw err;
      }
      warn?.(`Port ${candidatePort} is already in use. Trying ${candidatePort + 1}...`);
    }
  }

  throw new Error("Unable to start server");
}
