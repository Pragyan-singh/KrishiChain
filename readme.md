Run these cmds inside agrichain folder :

| Step | Command                                               | Purpose                   |
| ---- | ----------------------------------------------------- | ------------------------- |
| 1    | `cd ~/Desktop/KrishiChain/agrichain`                  | Go to project             |
| 2    | `npx hardhat clean`                                   | Clear old builds          |
| 3    | `npx hardhat compile`                                 | Compile contracts & types |
| 4    | `npx hardhat node`                                    | Start local blockchain    |
| 5    | `npx hardhat run scripts/demo.ts --network localhost` | Run the full demo         |
| 6    | `npx hardhat console --network localhost`             | Interact manually         |

Run this cmd inside agrichain-frontend folder : npm run dev
git init
git add .
git status
git commit -m "Initial commit: AgriChain Hardhat project setup"
git remote add origin https://github.com/Pragyan-singh/AgriChain.git
git branch -M main
git push -u origin main


### Run KrishiChain from scratch (local Hardhat)

Open **4 terminals** and run these in order.

---

## Terminal 1 — Contracts / Local chain (Hardhat)

```bash
cd ~/Desktop/KrishiChain/agrichain
npm install
npx hardhat clean
npx hardhat compile
npx hardhat node
```

Keep this running.

---

## Terminal 2 — Deploy contracts + write frontend addresses

```bash
cd ~/Desktop/KrishiChain/agrichain
npx hardhat run scripts/deploy.ts --network localhost
```

This writes `agrichain_frontend/public/addresses.localhost.json`.

---

## Terminal 3 — Backend (API + indexer)

```bash
cd ~/Desktop/KrishiChain/agrichain/backend
npm install
npm run generate
npm run migrate
npm run dev
```

If Prisma asks: **“Enter a name for the new migration”**, type `init` and press Enter.

Backend runs on `http://localhost:4000`.

---

## Terminal 4 — Frontend (Vite)

```bash
cd ~/Desktop/KrishiChain/agrichain_frontend
npm install
npm run dev
```

Open the URL it prints (usually `http://localhost:5173`).

---

### Wallet setup (important)
In MetaMask:
- Add/select **Localhost 8545**
- Chain ID **31337**
- Currency **ETH**

Then you can register/login, mint as seller, list crops, and buyer marketplace should show listings.