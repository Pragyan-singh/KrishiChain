| Step | Command                                               | Purpose                   |
| ---- | ----------------------------------------------------- | ------------------------- |
| 1    | `cd ~/Desktop/KrishiChain/agrichain`                  | Go to project             |
| 2    | `npx hardhat clean`                                   | Clear old builds          |
| 3    | `npx hardhat compile`                                 | Compile contracts & types |
| 4    | `npx hardhat node`                                    | Start local blockchain    |
| 5    | `npx hardhat run scripts/demo.ts --network localhost` | Run the full demo         |
| 6    | `npx hardhat console --network localhost`             | Interact manually         |
