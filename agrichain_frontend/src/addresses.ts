export type Addresses = {
    chainId: string;
    crop: string;
    stablecoin: string;
    marketplace: string;
    loanPool: string;
  };
  
  export async function loadAddresses(): Promise<Addresses> {
    // force localhost (31337)
    const res = await fetch("/addresses.localhost.json", { cache: "no-store" });
    if (!res.ok) throw new Error("addresses.localhost.json not found");
    return res.json();
  }