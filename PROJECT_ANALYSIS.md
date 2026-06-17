# KrishiChain (AgriChain) - Detailed Project Analysis

## Executive Summary

**KrishiChain** (also referred to as **AgriChain**) is a blockchain-based agricultural supply chain and financial platform that enables farmers to tokenize their crops as NFTs, trade them on a decentralized marketplace, and access collateralized loans. The platform combines Web3 technologies (Ethereum smart contracts) with traditional web infrastructure (Express.js backend, React frontend) to create a comprehensive agricultural finance ecosystem.

---

## 1. Project Overview

### 1.1 Core Purpose
The platform addresses three main problems in agricultural finance:
1. **Crop Tokenization**: Farmers can mint NFTs representing their crop batches with metadata (weight, harvest date)
2. **Decentralized Trading**: A marketplace for buying/selling crop NFTs using stablecoins
3. **Collateralized Lending**: Farmers can use crop NFTs as collateral to secure loans from lenders

### 1.2 Technology Stack

#### Blockchain Layer
- **Framework**: Hardhat (Ethereum development environment)
- **Solidity Version**: 0.8.24
- **Smart Contract Libraries**: OpenZeppelin Contracts v4.9.6
- **Network**: Local Hardhat network (localhost:8545) with Mumbai testnet support
- **Ethers.js**: v6.14.0+ for blockchain interactions

#### Backend Layer
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: SQLite (via Prisma ORM) - can be configured for PostgreSQL
- **Blockchain Integration**: Ethers.js v6.15.0
- **IPFS Storage**: Web3.Storage for metadata storage
- **Logging**: Pino logger

#### Frontend Layer
- **Framework**: React 19.2.0 with TypeScript
- **Build Tool**: Vite 7.1.10
- **Web3 Integration**: 
  - Wagmi v2.18.1 (React hooks for Ethereum)
  - Viem v2.38.2 (Ethereum library)
  - Web3Modal v2.7.1 (Wallet connection UI)
- **State Management**: TanStack Query (React Query) v5.90.5

---

## 2. Architecture Analysis

### 2.1 System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React + Wagmi)                  │
│  - User Authentication & Role Management                     │
│  - Dashboard (Farmer/Lender/Buyer views)                    │
│  - Wallet Connection (Web3Modal)                            │
│  - NFT Minting, Marketplace, Loan Management                │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP/REST API
┌──────────────────────▼──────────────────────────────────────┐
│              Backend (Express.js + Prisma)                   │
│  - REST API Endpoints                                        │
│  - User Authentication                                       │
│  - Database Operations (Users, NFTs, Loans, Listings)       │
│  - IPFS Metadata Pinning                                     │
└──────────────────────┬──────────────────────────────────────┘
                       │ Event Listening
┌──────────────────────▼──────────────────────────────────────┐
│              Blockchain Indexer (Event Listener)             │
│  - Real-time Event Monitoring                                │
│  - Database Synchronization                                  │
│  - Handles: Mint, Transfer, List, Purchase, Loan events     │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│         Smart Contracts (Ethereum/Hardhat Network)           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  CropToken   │  │  Marketplace │  │  LoanPool    │      │
│  │   (ERC721)   │  │              │  │              │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────┐                                          │
│  │MockStablecoin│                                          │
│  │   (ERC20)    │                                          │
│  └──────────────┘                                          │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Data Flow

1. **Crop Minting Flow**:
   - Farmer uploads crop metadata → Backend pins to IPFS → Frontend calls `CropToken.mintMyCrop()` → NFT minted → Indexer captures `Minted` event → Database updated

2. **Marketplace Flow**:
   - Seller lists NFT → `Marketplace.list()` → NFT transferred to marketplace → Indexer captures `Listed` event → Database updated
   - Buyer purchases → `Marketplace.buy()` → Stablecoin transfer → NFT transferred to buyer → Indexer captures `Purchased` event → Database updated

3. **Loan Flow**:
   - Borrower requests loan → `LoanPool.requestLoan()` → NFT transferred as collateral → Lender funds loan → Indexer captures `LoanRequested` event → Database updated
   - Repayment → `LoanPool.repay()` → NFT returned → Indexer captures `Repaid` event → Database updated
   - Default → `LoanPool.claimCollateral()` → NFT transferred to lender → Indexer captures `CollateralClaimed` event → Database updated

---

## 3. Smart Contracts Deep Dive

### 3.1 CropToken.sol (ERC721 NFT Contract)

**Purpose**: Represents crop batches as non-fungible tokens

**Key Features**:
- **Inheritance**: ERC721URIStorage, ERC721Enumerable, AccessControl, Ownable
- **Minting**: Two methods:
  - `mintForFarmer()`: Role-based minting (requires MINTER_ROLE)
  - `mintMyCrop()`: Public minting for farmers
- **Metadata**: Stores `BatchData` struct (weightKg, harvestDate) per token
- **Token URI**: IPFS-based metadata storage
- **Events**: `Minted` event with comprehensive data

**Security**:
- Access control via OpenZeppelin's AccessControl
- Input validation (non-zero addresses, non-empty URIs, positive weights)
- Safe minting with `_safeMint()`

**Notable Design Decisions**:
- Uses `Counters` for token ID generation
- Supports both role-based and public minting
- Enumerable extension for easier querying

### 3.2 Marketplace.sol

**Purpose**: Decentralized marketplace for trading crop NFTs

**Key Features**:
- **Payment**: Uses ERC20 stablecoin (MockStablecoin in demo)
- **Fee System**: Configurable fee in basis points (default 200 bps = 2%)
- **Listing Management**: Create, cancel, and purchase listings
- **Security**: ReentrancyGuard, Pausable, Ownable

**Core Functions**:
- `list()`: Seller lists NFT with price
- `cancel()`: Seller cancels their listing
- `buy()`: Buyer purchases listing (handles fee distribution)
- `setFee()`: Owner can update fee structure

**Security Features**:
- Reentrancy protection on all state-changing functions
- Pausable for emergency stops
- NFT escrow (marketplace holds NFT until purchase)
- Fee collector separation

### 3.3 LoanPool.sol

**Purpose**: Collateralized lending platform using crop NFTs

**Key Features**:
- **Loan Structure**: Stores borrower, lender, NFT collateral, principal, interest, due date
- **Loan Lifecycle**: Request → Active → Repaid/Defaulted
- **Interest Calculation**: Simple interest in basis points (max 50,000 bps = 500%)
- **Collateral Management**: NFT held in escrow until repayment or default

**Core Functions**:
- `requestLoan()`: Borrower creates loan request with NFT collateral
- `repay()`: Borrower repays principal + interest, retrieves NFT
- `claimCollateral()`: Lender claims NFT if loan defaults

**Security Features**:
- Reentrancy protection
- Interest rate cap (50,000 bps)
- Due date validation
- Automatic collateral transfer on default

### 3.4 MockStablecoin.sol

**Purpose**: ERC20 stablecoin for testing and demo purposes

**Features**: Standard ERC20 with minting capability for testing

---

## 4. Backend Analysis

### 4.1 API Endpoints

**Authentication**:
- `POST /api/auth/register`: User registration (name, email, password, role, walletAddress)
- `POST /api/auth/login`: User authentication

**Data Retrieval**:
- `GET /api/listings`: Get all active marketplace listings
- `GET /api/nfts/:owner`: Get NFTs owned by a user
- `GET /api/loans/:wallet`: Get loans for a wallet (borrower or lender)
- `GET /api/loans`: Get all loans

**Admin**:
- `POST /api/admin/pin-metadata`: Pin JSON metadata to IPFS

**Health**:
- `GET /health`: Health check endpoint

### 4.2 Database Schema (Prisma)

**User Model**:
- Stores user accounts with email, password, role (farmer/lender/buyer), wallet address
- Supports KYC status tracking
- Relationships: NFTs, Loans (as borrower)

**NFT Model**:
- Tracks on-chain NFTs in database
- Stores tokenId, contract address, metadata URI
- Unique constraint on (tokenId, contract)
- Relationships: Owner (User), Listings, Loans

**Loan Model**:
- Mirrors on-chain loan state
- Stores loanId, borrower, lender, principal, interest, due date, status
- Tracks repayment and default timestamps
- Relationship: NFT (collateral)

**Listing Model**:
- Tracks marketplace listings
- Stores listingId, NFT reference, seller, price, active status
- Tracks creation and closure timestamps

### 4.3 Blockchain Indexer

**Purpose**: Synchronize on-chain events with database

**Event Handlers**:
1. **handleMint()**: Creates NFT record when `Minted` event is emitted
2. **handleTransfer()**: Updates NFT owner on `Transfer` events
3. **handleListed()**: Creates listing record on `Listed` events
4. **handleCancelled()**: Marks listing as inactive on `Cancelled` events
5. **handlePurchased()**: Closes listing and updates NFT owner on `Purchased` events
6. **handleLoanRequested()**: Creates loan record on `LoanRequested` events
7. **handleRepaid()**: Updates loan status to "Repaid" on `Repaid` events
8. **handleCollateralClaimed()**: Updates loan status to "Defaulted" on `CollateralClaimed` events

**Features**:
- Real-time event listening using ethers.js
- Graceful error handling (continues on user lookup failures)
- Automatic provider connection management
- Signal handling for graceful shutdown

**Limitations**:
- No historical event replay (only listens to new events)
- Requires users to exist in database before NFT minting
- No event deduplication mechanism

### 4.4 IPFS Integration

**Purpose**: Store crop metadata off-chain

**Implementation**: Uses Web3.Storage service
- `pinJSON()`: Pins JSON metadata to IPFS, returns IPFS URI
- `pinFile()`: Pins file to IPFS

**Usage**: Metadata stored as `ipfs://{cid}/metadata.json`

---

## 5. Frontend Analysis

### 5.1 Component Structure

**Authentication Components**:
- `Authentication.tsx`: Main auth wrapper
- `Login.tsx`: Login form
- `Register.tsx`: Registration form

**Dashboard Components**:
- `Dashboard.tsx`: Role-based routing to specific dashboards
- `SellerDashboard.tsx`: Farmer view (mint NFTs, view owned crops)
- `LenderDashboard.tsx`: Lender view (view available loans, manage lending)
- `Marketplace.tsx`: Buyer view (browse and purchase crops)

**Shared Components**:
- `Wallet.tsx`: Wallet connection and management
- `FileUpload.tsx`: File upload for crop metadata
- `BuyCropModal.tsx`: Purchase flow modal
- `Actions.tsx`: Common action buttons

### 5.2 State Management

**AuthContext**: 
- Manages user authentication state
- Provides login/logout functionality
- Stores user data (role, wallet address, etc.)

**Wagmi Integration**:
- Wallet connection via Web3Modal
- Contract interaction hooks
- Network configuration

**React Query**:
- Server state management
- API data fetching and caching
- Optimistic updates

### 5.3 User Roles

1. **Farmer**: Can mint crop NFTs, list them for sale, request loans
2. **Lender**: Can view loan requests, fund loans, claim collateral on defaults
3. **Buyer**: Can browse marketplace, purchase crop NFTs

---

## 6. Workflow Analysis

### 6.1 Complete User Journey (Farmer)

1. **Registration**: User registers with email, password, role="farmer", wallet address
2. **Wallet Connection**: User connects wallet via Web3Modal
3. **Crop Minting**: 
   - Upload crop metadata (image, details)
   - Backend pins to IPFS
   - Frontend calls `CropToken.mintMyCrop()` with IPFS URI
   - NFT minted, indexer updates database
4. **Listing for Sale**:
   - Approve marketplace to transfer NFT
   - Call `Marketplace.list()` with price
   - NFT escrowed, listing appears in marketplace
5. **Requesting Loan** (Alternative):
   - Approve LoanPool to transfer NFT
   - Call `LoanPool.requestLoan()` with terms
   - NFT escrowed, loan created, funds received

### 6.2 Complete User Journey (Buyer)

1. **Registration**: User registers with role="buyer"
2. **Wallet Connection**: Connect wallet
3. **Browse Marketplace**: View active listings via `/api/listings`
4. **Purchase**:
   - Approve stablecoin spending
   - Call `Marketplace.buy()` with listingId
   - NFT transferred, stablecoin deducted (including fee)

### 6.3 Complete User Journey (Lender)

1. **Registration**: User registers with role="lender"
2. **Wallet Connection**: Connect wallet
3. **View Loans**: Browse available loan requests
4. **Fund Loan**: Approve stablecoin, call `LoanPool.requestLoan()` as lender
5. **Monitor**: Track loan status, claim collateral if defaulted

---

## 7. Security Analysis

### 7.1 Smart Contract Security

**Strengths**:
- ✅ Uses OpenZeppelin battle-tested contracts
- ✅ ReentrancyGuard on critical functions
- ✅ Access control for sensitive operations
- ✅ Input validation on all user inputs
- ✅ Pausable mechanism for emergency stops

**Potential Concerns**:
- ⚠️ Interest rate cap (50,000 bps) is very high (500%)
- ⚠️ No time-lock on fee changes
- ⚠️ No maximum loan duration limit
- ⚠️ MockStablecoin has unlimited minting (acceptable for demo)

### 7.2 Backend Security

**Strengths**:
- ✅ CORS configuration
- ✅ Input validation on API endpoints
- ✅ Database constraints (unique emails, wallet addresses)

**Concerns**:
- ⚠️ **CRITICAL**: Passwords stored in plain text (should use bcrypt/argon2)
- ⚠️ No rate limiting on API endpoints
- ⚠️ No authentication middleware (anyone can call endpoints)
- ⚠️ No input sanitization
- ⚠️ No HTTPS enforcement

### 7.3 Frontend Security

**Strengths**:
- ✅ Wallet connection via Web3Modal (secure)
- ✅ Contract interactions through Wagmi (type-safe)

**Concerns**:
- ⚠️ No input validation on client side
- ⚠️ API keys might be exposed in frontend code

---

## 8. Testing & Deployment

### 8.1 Testing

**Test Files**:
- `CropToken.test.ts`: NFT minting and metadata tests
- `Marketplace.test.ts`: Listing and purchase flow tests
- `LoanPool.test.ts`: Loan lifecycle tests
- `Flow.test.ts`: End-to-end integration tests

**Demo Script**: `scripts/demo.ts` provides complete workflow demonstration

### 8.2 Deployment

**Local Development**:
1. Start Hardhat node: `npx hardhat node`
2. Deploy contracts: `npx hardhat run scripts/demo.ts --network localhost`
3. Start backend: `cd backend && npm run dev`
4. Start frontend: `cd agrichain_frontend && npm run dev`

**Network Configuration**:
- Localhost: Chain ID 31337
- Mumbai testnet: Configured but commented out

---

## 9. Strengths & Weaknesses

### 9.1 Strengths

1. **Comprehensive Solution**: Covers full agricultural finance lifecycle
2. **Modern Tech Stack**: Uses latest versions of React, Wagmi, Ethers.js
3. **Type Safety**: TypeScript throughout, TypeChain for contract types
4. **Event Indexing**: Real-time blockchain event synchronization
5. **IPFS Integration**: Decentralized metadata storage
6. **Role-Based Access**: Different dashboards for different user types
7. **Modular Architecture**: Clear separation of concerns

### 9.2 Weaknesses & Areas for Improvement

1. **Security**:
   - Plain text password storage (CRITICAL)
   - No API authentication
   - No rate limiting
   - No input sanitization

2. **Indexer**:
   - No historical event replay
   - No event deduplication
   - Fails silently on missing users

3. **Database**:
   - SQLite for production (should use PostgreSQL)
   - No database migrations strategy
   - No backup mechanism

4. **Error Handling**:
   - Limited error messages to users
   - No error logging service
   - No retry mechanisms

5. **Testing**:
   - Limited test coverage
   - No integration tests for backend
   - No E2E tests for frontend

6. **Documentation**:
   - Limited inline documentation
   - No API documentation
   - No deployment guide

7. **Scalability**:
   - No caching layer
   - No database indexing strategy
   - Synchronous event processing

---

## 10. Recommendations

### 10.1 Immediate (Critical)

1. **Implement Password Hashing**: Use bcrypt or argon2
2. **Add API Authentication**: JWT tokens or session-based auth
3. **Add Input Validation**: Use libraries like Zod or Joi
4. **Implement Rate Limiting**: Prevent abuse

### 10.2 Short-term

1. **Historical Event Replay**: Add ability to backfill events
2. **Error Logging**: Integrate Sentry or similar
3. **Database Migration**: Switch to PostgreSQL
4. **API Documentation**: Add OpenAPI/Swagger docs

### 10.3 Long-term

1. **Add More Test Coverage**: Unit, integration, E2E tests
2. **Implement Caching**: Redis for frequently accessed data
3. **Add Monitoring**: Application performance monitoring
4. **Multi-chain Support**: Deploy to multiple networks
5. **Mobile App**: React Native version
6. **Analytics Dashboard**: Track platform metrics

---

## 11. Use Cases & Market Fit

### 11.1 Target Users

1. **Small-scale Farmers**: Need access to capital, want to sell crops directly
2. **Agricultural Investors**: Want to invest in crop futures
3. **Lenders**: Want to provide loans with NFT collateral
4. **Buyers**: Want to purchase crops directly from farmers

### 11.2 Market Opportunities

- **Supply Chain Transparency**: NFT metadata can track crop origin
- **Fair Trade**: Direct farmer-to-buyer transactions
- **Financial Inclusion**: Access to loans without traditional banking
- **Crop Insurance**: NFT ownership can be used for insurance claims

---

## 12. Conclusion

KrishiChain is a well-architected blockchain-based agricultural finance platform that demonstrates a solid understanding of Web3 development. The project successfully combines smart contracts, backend APIs, and frontend interfaces to create a functional MVP. However, it requires significant security improvements before production deployment, particularly around authentication and password handling.

The codebase shows good separation of concerns, modern technology choices, and a comprehensive feature set. With the recommended improvements, this could become a production-ready platform for agricultural finance.

**Overall Assessment**: ⭐⭐⭐⭐ (4/5)
- Architecture: Excellent
- Security: Needs Improvement
- Code Quality: Good
- Documentation: Fair
- Testing: Needs Improvement

---

## Appendix: File Structure Summary

```
KrishiChain/
├── agrichain/                    # Smart contracts & Hardhat project
│   ├── contracts/                # Solidity contracts
│   ├── scripts/                  # Deployment & demo scripts
│   ├── test/                     # Hardhat tests
│   ├── typechain-types/          # Generated TypeScript types
│   └── backend/                  # Express.js backend
│       ├── src/
│       │   ├── server.ts         # Express server
│       │   ├── indexer.ts        # Blockchain event indexer
│       │   ├── ipfs.ts           # IPFS integration
│       │   └── config.ts         # Configuration
│       └── prisma/               # Database schema
├── agrichain_frontend/           # React frontend
│   ├── src/
│   │   ├── components/           # React components
│   │   ├── contexts/             # React contexts
│   │   ├── contracts/            # Contract ABIs & addresses
│   │   └── utils/                # Utility functions
└── readme.md                     # Setup instructions
```

---

*Analysis generated on: $(date)*
*Project: KrishiChain (AgriChain)*
*Version: 0.1.0*

