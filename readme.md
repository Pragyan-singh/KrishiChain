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