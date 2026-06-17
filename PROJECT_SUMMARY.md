# KrishiChain (AgriChain) - Executive Summary

## What is KrishiChain?

**KrishiChain** is a blockchain-based agricultural finance platform that enables farmers to:
- **Tokenize crops** as NFTs with metadata (weight, harvest date)
- **Trade crops** on a decentralized marketplace using stablecoins
- **Access loans** using crop NFTs as collateral

---

## Technology Stack

| Layer | Technologies |
|-------|-------------|
| **Blockchain** | Hardhat, Solidity 0.8.24, OpenZeppelin, Ethers.js v6 |
| **Backend** | Node.js, Express.js, TypeScript, Prisma ORM, SQLite/PostgreSQL |
| **Frontend** | React 19, TypeScript, Vite, Wagmi, Viem, Web3Modal |
| **Storage** | IPFS (Web3.Storage) for metadata |

---

## Core Components

### 1. Smart Contracts (3 Main Contracts)

**CropToken.sol** (ERC721 NFT)
- Mints crop NFTs with metadata
- Stores batch data (weight, harvest date)
- Supports role-based and public minting

**Marketplace.sol**
- Decentralized marketplace for crop NFTs
- Uses ERC20 stablecoin for payments
- 2% platform fee (configurable)
- Escrow-based trading

**LoanPool.sol**
- Collateralized lending platform
- NFT-backed loans
- Automatic collateral seizure on default
- Simple interest calculation

### 2. Backend API (Express.js)

**Endpoints**:
- Authentication (register/login)
- Listings (marketplace data)
- NFTs (user-owned crops)
- Loans (borrower/lender data)
- IPFS metadata pinning

**Blockchain Indexer**:
- Real-time event listening
- Synchronizes on-chain events with database
- Handles: Mint, Transfer, List, Purchase, Loan events

### 3. Frontend (React)

**Role-Based Dashboards**:
- **Farmer**: Mint crops, list for sale, request loans
- **Lender**: View loans, fund loans, claim collateral
- **Buyer**: Browse marketplace, purchase crops

**Features**:
- Wallet connection (Web3Modal)
- Contract interactions (Wagmi)
- Real-time data (React Query)

---

## Key Workflows

### Farmer Journey
1. Register → Connect Wallet
2. Upload crop metadata → Mint NFT
3. List NFT on marketplace OR request loan with NFT as collateral

### Buyer Journey
1. Register → Connect Wallet
2. Browse marketplace listings
3. Purchase NFT with stablecoin

### Lender Journey
1. Register → Connect Wallet
2. View loan requests
3. Fund loans → Monitor → Claim collateral if defaulted

---

## Architecture Flow

```
Frontend (React) 
    ↓ HTTP API
Backend (Express + Prisma)
    ↓ Event Listening
Blockchain Indexer
    ↓
Smart Contracts (Ethereum)
    - CropToken (NFT)
    - Marketplace (Trading)
    - LoanPool (Lending)
```

---

## Database Schema

- **User**: Accounts with roles (farmer/lender/buyer), wallet addresses
- **NFT**: On-chain NFTs tracked in database (tokenId, contract, metadata URI, owner)
- **Loan**: Loan records (borrower, lender, principal, interest, status, collateral NFT)
- **Listing**: Marketplace listings (NFT, seller, price, active status)

---

## Strengths

✅ **Comprehensive Solution**: Full agricultural finance lifecycle  
✅ **Modern Stack**: Latest React, Wagmi, Ethers.js versions  
✅ **Type Safety**: TypeScript + TypeChain throughout  
✅ **Real-time Sync**: Blockchain event indexing  
✅ **Decentralized Storage**: IPFS for metadata  
✅ **Role-Based UI**: Different dashboards per user type  

---

## Critical Issues to Address

🔴 **Security**:
- Passwords stored in plain text (MUST use bcrypt/argon2)
- No API authentication (add JWT/sessions)
- No rate limiting
- No input sanitization

🟡 **Indexer**:
- No historical event replay
- No event deduplication
- Fails silently on missing users

🟡 **Database**:
- SQLite for production (should use PostgreSQL)
- No backup strategy

---

## Quick Start

```bash
# 1. Start blockchain
cd agrichain
npx hardhat node

# 2. Deploy contracts
npx hardhat run scripts/demo.ts --network localhost

# 3. Start backend
cd backend
npm run dev

# 4. Start frontend
cd agrichain_frontend
npm run dev
```

---

## Project Statistics

- **Smart Contracts**: 4 (CropToken, Marketplace, LoanPool, MockStablecoin)
- **Backend Endpoints**: 8+ REST API endpoints
- **Frontend Components**: 10+ React components
- **Database Models**: 4 (User, NFT, Loan, Listing)
- **Event Handlers**: 8 blockchain event handlers

---

## Use Cases

1. **Crop Tokenization**: Farmers create digital certificates for crop batches
2. **Direct Trading**: Eliminate middlemen in agricultural supply chain
3. **Access to Capital**: Farmers get loans using crops as collateral
4. **Supply Chain Transparency**: Track crop origin via NFT metadata
5. **Fair Trade**: Direct farmer-to-buyer transactions

---

## Assessment

**Overall**: ⭐⭐⭐⭐ (4/5)

- **Architecture**: Excellent separation of concerns
- **Security**: Needs critical improvements
- **Code Quality**: Good, modern practices
- **Documentation**: Fair, could be improved
- **Testing**: Limited coverage

**Status**: Functional MVP, requires security hardening before production

---

## Next Steps (Priority Order)

1. **CRITICAL**: Implement password hashing
2. **CRITICAL**: Add API authentication
3. **HIGH**: Add input validation & rate limiting
4. **MEDIUM**: Historical event replay for indexer
5. **MEDIUM**: Switch to PostgreSQL
6. **LOW**: Add comprehensive test coverage
7. **LOW**: API documentation (OpenAPI/Swagger)

---

*For detailed analysis, see PROJECT_ANALYSIS.md*

