SkillCoin Platform 

SkillCoin, aims to build a decentralized gamified learning platform where users earn verifiable skill badges as NFTs and receive token rewards for learning achievements and validations on blockchain networks. Its objective is to create a secure, transparent, and interactive educational ecosystem that incentivizes skill development through blockchain technology integration.
This guide explains how to set up, deploy, and run the SkillCoin project after cloning or downloading the repository.

Prerequisites
Node.js v18+ and npm

Rust 1.70+ with Cargo

Docker and Docker Compose

Git

(Optional) PostgreSQL client

Setup Steps
1. Clone the Repository
bash
git clone https://github.com/muhammedsirfan/SKILLCOIN.git
cd SKILLCOIN
2. Install Dependencies
Backend:

bash
cd backend
npm install
Frontend:

bash
cd ../frontend
npm install
Rust Miner:

bash
cd ../rust-miner
cargo build --release
3. Deploy Smart Contracts
Start Ethereum local node:

bash
npx hardhat node
Deploy contracts:

bash
cd backend
npx hardhat run scripts/deploy-contracts.js --network localhost
The contract addresses will be saved automatically in backend/.env.

4. Start Required Services
Open four terminal windows and run the following:

Terminal 1: Docker Services

Start infrastructure (Ethereum node and Postgres):

bash
cd skillcoin-platform
docker-compose -f docker-compose.simple.yml up -d
Terminal 2: Rust Miner

bash
cd rust-miner
cargo run --release
Terminal 3: Backend API

bash
cd backend
npm run dev
Terminal 4: Frontend (Optional)

bash
cd frontend
npm start
5. Verify Running Services
Check services are running by curling their health endpoints:

bash
curl http://localhost:3000/api/health
curl http://localhost:3001/api/health
curl http://localhost:8545
All should respond with valid status messages.

6. Test API Endpoints (Examples)
Create a test badge:

bash
curl -X POST http://localhost:3000/api/completions/record \
-H "Content-Type: application/json" \
-d '{
  "completionId": "test_001",
  "studentId": "student_123",
  "studentWallet": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  "courseName": "Blockchain Basics",
  "skillName": "Smart Contracts",
  "level": "Beginner",
  "institutionId": "test_uni",
  "grade": "A",
  "userId": "admin",
  "metadataURI": "ipfs://test"
}'
Check balance for wallet:

bash
curl http://localhost:3000/api/balance/0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
Notes
Use the simplified Docker Compose file (docker-compose.simple.yml) for easier startup and fewer dependencies during development.

The .env file in the backend directory must include deployed contract addresses.

For full enterprise features, setup Hyperledger Fabric separately (not covered here).

Frontend dashboard runs on http://localhost:3002 (default).
