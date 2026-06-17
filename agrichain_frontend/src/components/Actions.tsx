// src/components/Actions.tsx
import React, { useEffect, useState } from "react";
import { usePublicClient, useWalletClient, useAccount } from "wagmi";
import CropTokenArtifact from "../abi/CropToken.json";
import { CONTRACTS } from "../contracts";
import { ethers } from "ethers";
import type { Address } from "viem";

/**
 * Actions component (robust write paths)
 * - Uses publicClient.readContract for reads (guarded)
 * - For writes:
 *   1) if walletClient.writeContract exists, call it
 *   2) else fallback to ethers + window.ethereum: encode function data and signer.sendTransaction
 *
 * This avoids relying on a particular viem helper being exported by the version installed.
 */

export default function Actions(): React.ReactElement {
  const publicClient = usePublicClient(); // may be undefined briefly
  const walletClient = useWalletClient(); // may be undefined until connected
  const { address: userAddress } = useAccount();

  const cropAddress = (CONTRACTS?.cropToken?.address || "") as Address;
  const cropAbi = CropTokenArtifact.abi as any;

  // UI state
  const [tokenId, setTokenId] = useState<number>(1);
  const [toAddress, setToAddress] = useState<string>("");
  const [owner, setOwner] = useState<string | null>(null);
  const [loadingRead, setLoadingRead] = useState(false);
  const [txPending, setTxPending] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // helper to resolve the "real" wallet client object
  function resolveWalletClient(): any | undefined {
    if (!walletClient) return undefined;
    if ((walletClient as any).writeContract) return walletClient;
    if ((walletClient as any).data) {
      if ((walletClient as any).data.writeContract) return (walletClient as any).data;
      return (walletClient as any).data;
    }
    return walletClient;
  }

  // READ: ownerOf(tokenId)
  async function fetchOwnerOf() {
    setError(null);

    if (!publicClient) {
      setError("Public client not initialized yet.");
      return;
    }
    if (!cropAddress) {
      setError("CropToken address not configured.");
      return;
    }

    setLoadingRead(true);
    try {
      const res = await publicClient.readContract({
        address: cropAddress,
        abi: cropAbi,
        functionName: "ownerOf",
        args: [BigInt(tokenId)],
      } as any);
      setOwner(String(res));
    } catch (e: any) {
      console.error("readContract ownerOf error:", e);
      setOwner(null);
      setError(e?.message ?? String(e));
    } finally {
      setLoadingRead(false);
    }
  }

  // Generic write helper (tries walletClient.writeContract -> ethers fallback)
  async function performWriteWithFallback(functionName: string, fnArgs: any[] = []) {
    setError(null);
    if (!cropAddress) throw new Error("CropToken address not configured.");

    // 1) try walletClient.writeContract if available
    try {
      const wClient = resolveWalletClient();
      if (wClient && typeof wClient.writeContract === "function") {
        const tx = await wClient.writeContract({
          address: cropAddress,
          abi: cropAbi,
          functionName,
          args: fnArgs,
        } as any);
        return tx;
      }
    } catch (e) {
      console.warn("walletClient.writeContract attempt failed — falling back to ethers:", e);
      // continue to fallback
    }

    // 2) Fallback: use ethers + window.ethereum
    if (!(window as any).ethereum) {
      throw new Error("No injected wallet (window.ethereum) found for fallback write.");
    }

    // Build interface and encoded data
    const iface = new ethers.Interface(cropAbi);
    const data = iface.encodeFunctionData(functionName, fnArgs);

    // Use ethers provider/signer connected to window.ethereum
    const provider = new ethers.BrowserProvider((window as any).ethereum as any, "any");
    // On some setups, you may need to request accounts first:
    try {
      await provider.send("eth_requestAccounts", []);
    } catch {
      // ignore request failure — signer.getAddress() will prompt if necessary
    }
    const signer = await provider.getSigner();

    // Send transaction
    const txResp = await signer.sendTransaction({
      to: cropAddress as string,
      data,
    } as any);

    return txResp;
  }

  // WRITE: mintForFarmer (example)
  async function handleMintForFarmer() {
    setError(null);
    setTxPending(true);
    setTxHash(null);

    try {
      const to = toAddress || userAddress;
      if (!to) throw new Error("No recipient address specified and wallet not connected.");

      const tx = await performWriteWithFallback("mintForFarmer", [
        to,
        "https://example.com/metadata.json",
        BigInt(100),
        BigInt(Math.floor(Date.now() / 1000)),
      ]);

      const possibleHash = (tx as any).hash || (tx as any).transactionHash || null;
      if (possibleHash) setTxHash(String(possibleHash));

      // wait for confirmation if possible
      if (tx && typeof (tx as any).wait === "function") {
        await (tx as any).wait();
      } else {
        await tx;
      }

      // refresh read
      await fetchOwnerOf();
    } catch (e: any) {
      console.error("mintForFarmer error:", e);
      setError(e?.message ?? String(e));
    } finally {
      setTxPending(false);
    }
  }

  // WRITE: safeTransferFrom
  async function handleTransfer() {
    setError(null);
    setTxPending(true);
    setTxHash(null);

    try {
      const from = userAddress;
      const to = toAddress;
      if (!from) throw new Error("Wallet not connected or from address missing.");
      if (!to) throw new Error("Specify recipient address.");

      const tx = await performWriteWithFallback("safeTransferFrom", [from, to, BigInt(tokenId)]);

      const possibleHash = (tx as any).hash || (tx as any).transactionHash || null;
      if (possibleHash) setTxHash(String(possibleHash));

      if (tx && typeof (tx as any).wait === "function") {
        await (tx as any).wait();
      } else {
        await tx;
      }

      // refresh owner
      await fetchOwnerOf();
    } catch (e: any) {
      console.error("transfer error:", e);
      setError(e?.message ?? String(e));
    } finally {
      setTxPending(false);
    }
  }

  useEffect(() => {
    // optional initial read
    fetchOwnerOf().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
      <h3>CropToken actions (robust write fallback)</h3>

      <div style={{ marginBottom: 8 }}>
        <label>Token ID: </label>
        <input
          type="number"
          value={tokenId}
          onChange={(e) => setTokenId(Number(e.target.value))}
          style={{ width: 140, marginRight: 8 }}
        />
        <button onClick={fetchOwnerOf} disabled={loadingRead}>
          {loadingRead ? "Reading..." : "Fetch ownerOf"}
        </button>
      </div>

      <div style={{ marginBottom: 8 }}>
        <strong>Owner:</strong> {owner ?? "—"}
      </div>

      <hr />

      <div style={{ marginTop: 12 }}>
        <h4>Mint (mintForFarmer)</h4>
        <div style={{ marginBottom: 6 }}>
          <label>To: </label>
          <input
            value={toAddress}
            onChange={(e) => setToAddress(e.target.value)}
            placeholder="0x..."
            style={{ width: 320 }}
          />
        </div>

        <div style={{ marginTop: 6 }}>
          <button onClick={handleMintForFarmer} disabled={txPending}>
            {txPending ? "Processing…" : "Mint for Farmer"}
          </button>
        </div>

        {txHash && (
          <div style={{ marginTop: 8 }}>
            Tx Hash: <code>{txHash}</code>
          </div>
        )}
      </div>

      <hr />

      <div style={{ marginTop: 12 }}>
        <h4>Transfer (safeTransferFrom)</h4>
        <div style={{ marginBottom: 6 }}>
          <label>To: </label>
          <input
            value={toAddress}
            onChange={(e) => setToAddress(e.target.value)}
            placeholder="0x..."
            style={{ width: 320 }}
          />
        </div>
        <div style={{ marginTop: 6 }}>
          <button onClick={handleTransfer} disabled={txPending}>
            {txPending ? "Processing…" : "Transfer token"}
          </button>
        </div>
      </div>

      {error && (
        <div style={{ marginTop: 12, color: "crimson" }}>
          <strong>Error:</strong> {error}
        </div>
      )}
    </div>
  );
}
