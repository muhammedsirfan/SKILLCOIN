const express = require('express');
const { ethers } = require('ethers');
const cors = require('cors');
const { Gateway, Wallets } = require('fabric-network');
const path = require('path');
const fs = require('fs');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

// Configuration
const CONFIG = {
    ethereum: {
        rpcUrl: process.env.ETH_RPC_URL || 'http://localhost:8545',
        chainId: process.env.CHAIN_ID || 1337,
        skillCoinAddress: process.env.SKILLCOIN_ADDRESS,
        badgeAddress: process.env.BADGE_ADDRESS,
        validatorAddress: process.env.VALIDATOR_ADDRESS,
        privateKey: process.env.PRIVATE_KEY
    },
    fabric: {
        connectionProfile: process.env.FABRIC_CONNECTION_PROFILE || './connection-profile.json',
        channelName: process.env.FABRIC_CHANNEL || 'skillcoin-channel',
        chaincodeName: process.env.FABRIC_CHAINCODE || 'skillcoin',
        walletPath: process.env.FABRIC_WALLET_PATH || './wallet'
    },
    rustMiner: {
        url: process.env.RUST_MINER_URL || 'http://localhost:3001'
    },
    bigchaindb: {
        apiUrl: process.env.BIGCHAINDB_URL || 'http://localhost:9984'
    }
};

// ABI definitions (simplified - in production, import from build artifacts)
const SKILLCOIN_ABI = [
    "function mint(address to, uint256 amount, string calldata reason) external",
    "function balanceOf(address account) external view returns (uint256)",
    "function transfer(address to, uint256 amount) external returns (bool)"
];

const BADGE_ABI = [
    "function issueBadge(address student, string calldata skillName, string calldata level, string calldata metadataURI, bytes32 fabricTxHash) external returns (uint256)",
    "function verifyBadge(uint256 tokenId) external",
    "function getUserBadges(address user) external view returns (uint256[])",
    "function getBadgeDetails(uint256 tokenId) external view returns (tuple(string skillName, string level, uint256 issuedAt, address institution, string metadataURI, bytes32 fabricTxHash, bool verified))",
    "event BadgeIssued(uint256 indexed tokenId, address indexed student, string skillName, string level, address institution, bytes32 fabricTxHash)"
];

const VALIDATOR_ABI = [
    "function createChallenge(string calldata challengeType, uint256 difficulty, uint256 blockNumber, bytes32 blockHash) external returns (uint256)",
    "function completeChallenge(uint256 challengeId, bytes32 solutionHash) external",
    "function getChallengeDetails(uint256 challengeId) external view returns (tuple(uint256 id, string challengeType, uint256 difficulty, uint256 reward, uint256 blockNumber, bytes32 blockHash, bool completed, address validator))"
];

// Initialize Ethereum provider and contracts
let provider, signer, skillCoinContract, badgeContract, validatorContract;

async function initEthereum() {
    provider = new ethers.JsonRpcProvider(CONFIG.ethereum.rpcUrl);
    signer = new ethers.Wallet(CONFIG.ethereum.privateKey, provider);
    
    skillCoinContract = new ethers.Contract(
        CONFIG.ethereum.skillCoinAddress,
        SKILLCOIN_ABI,
        signer
    );
    
    badgeContract = new ethers.Contract(
        CONFIG.ethereum.badgeAddress,
        BADGE_ABI,
        signer
    );
    
    validatorContract = new ethers.Contract(
        CONFIG.ethereum.validatorAddress,
        VALIDATOR_ABI,
        signer
    );
    
    console.log('Ethereum contracts initialized');
}

// Initialize Hyperledger Fabric connection
async function connectToFabric(userId) {
    const ccpPath = path.resolve(CONFIG.fabric.connectionProfile);
    const ccp = JSON.parse(fs.readFileSync(ccpPath, 'utf8'));
    
    const walletPath = path.join(process.cwd(), CONFIG.fabric.walletPath);
    const wallet = await Wallets.newFileSystemWallet(walletPath);
    
    const identity = await wallet.get(userId);
    if (!identity) {
        throw new Error(`Identity ${userId} not found in wallet`);
    }
    
    const gateway = new Gateway();
    await gateway.connect(ccp, {
        wallet,
        identity: userId,
        discovery: { enabled: true, asLocalhost: true }
    });
    
    const network = await gateway.getNetwork(CONFIG.fabric.channelName);
    const contract = network.getContract(CONFIG.fabric.chaincodeName);
    
    return { gateway, contract };
}

// Routes

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Register Institution
app.post('/api/institutions/register', async (req, res) => {
    try {
        const { institutionId, name, ethereumAddress, userId } = req.body;
        
        const { gateway, contract } = await connectToFabric(userId);
        
        await contract.submitTransaction(
            'RegisterInstitution',
            institutionId,
            name,
            ethereumAddress
        );
        
        await gateway.disconnect();
        
        res.json({
            success: true,
            message: 'Institution registered successfully',
            institutionId
        });
    } catch (error) {
        console.error('Error registering institution:', error);
        res.status(500).json({ error: error.message });
    }
});

// Record course progress
app.post('/api/progress/update', async (req, res) => {
    try {
        const { studentId, courseId, progress, milestoneKey, userId } = req.body;
        
        const { gateway, contract } = await connectToFabric(userId);
        
        await contract.submitTransaction(
            'RecordCourseProgress',
            studentId,
            courseId,
            progress.toString(),
            milestoneKey || ''
        );
        
        await gateway.disconnect();
        
        res.json({
            success: true,
            message: 'Progress updated successfully',
            studentId,
            courseId,
            progress
        });
    } catch (error) {
        console.error('Error updating progress:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get student progress
app.get('/api/progress/:studentId/:courseId', async (req, res) => {
    try {
        const { studentId, courseId } = req.params;
        const { userId } = req.query;
        
        const { gateway, contract } = await connectToFabric(userId);
        
        const result = await contract.evaluateTransaction(
            'GetStudentProgress',
            studentId,
            courseId
        );
        
        await gateway.disconnect();
        
        const progress = JSON.parse(result.toString());
        res.json(progress);
    } catch (error) {
        console.error('Error getting progress:', error);
        res.status(500).json({ error: error.message });
    }
});

// Record course completion and trigger badge issuance
app.post('/api/completions/record', async (req, res) => {
    try {
        const {
            completionId,
            studentId,
            studentWallet,
            courseName,
            skillName,
            level,
            institutionId,
            grade,
            userId,
            metadataURI
        } = req.body;
        
        // Step 1: Record completion in Fabric
        const { gateway, contract } = await connectToFabric(userId);
        
        const fabricTx = await contract.submitTransaction(
            'RecordCourseCompletion',
            completionId,
            studentId,
            studentWallet,
            courseName,
            skillName,
            level,
            institutionId,
            grade
        );
        
        const fabricTxHash = ethers.keccak256(fabricTx);
        
        // Step 2: Issue badge on Ethereum
        const tx = await badgeContract.issueBadge(
            studentWallet,
            skillName,
            level,
            metadataURI || `ipfs://badge-metadata/${completionId}`,
            fabricTxHash
        );
        
        const receipt = await tx.wait();
        
        // Extract badge token ID from event
        const badgeIssuedEvent = receipt.logs.find(
            log => log.fragment && log.fragment.name === 'BadgeIssued'
        );
        const tokenId = badgeIssuedEvent ? badgeIssuedEvent.args[0].toString() : null;
        
        // Step 3: Update Fabric with Ethereum transaction info
        await contract.submitTransaction(
            'UpdateCompletionWithBadge',
            completionId,
            receipt.hash,
            tokenId
        );
        
        // Step 4: Create mining challenge
        const challengeResponse = await axios.post(`${CONFIG.rustMiner.url}/api/challenges/create`, {
            blockData: {
                transaction_type: 'badge_issuance',
                badge_id: tokenId,
                student_address: studentWallet,
                skill_name: skillName,
                level: level,
                institution: institutionId,
                fabric_tx_hash: fabricTxHash
            }
        });
        
        // Step 5: Store in BigchainDB for permanent archive
        await storeToBigchainDB({
            completionId,
            studentWallet,
            skillName,
            level,
            ethereumTxHash: receipt.hash,
            fabricTxHash,
            badgeTokenId: tokenId,
            timestamp: new Date().toISOString()
        });
        
        await gateway.disconnect();
        
        res.json({
            success: true,
            completionId,
            ethereumTxHash: receipt.hash,
            badgeTokenId: tokenId,
            fabricTxHash,
            challengeId: challengeResponse.data.challengeId,
            message: 'Badge issued successfully'
        });
    } catch (error) {
        console.error('Error recording completion:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get student badges
app.get('/api/badges/:walletAddress', async (req, res) => {
    try {
        const { walletAddress } = req.params;
        
        const badgeIds = await badgeContract.getUserBadges(walletAddress);
        
        const badges = await Promise.all(
            badgeIds.map(async (id) => {
                const details = await badgeContract.getBadgeDetails(id);
                return {
                    tokenId: id.toString(),
                    skillName: details.skillName,
                    level: details.level,
                    issuedAt: new Date(Number(details.issuedAt) * 1000).toISOString(),
                    institution: details.institution,
                    metadataURI: details.metadataURI,
                    verified: details.verified
                };
            })
        );
        
        res.json({ badges });
    } catch (error) {
        console.error('Error getting badges:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get SkillCoin balance
app.get('/api/balance/:walletAddress', async (req, res) => {
    try {
        const { walletAddress } = req.params;
        const balance = await skillCoinContract.balanceOf(walletAddress);
        
        res.json({
            address: walletAddress,
            balance: ethers.formatEther(balance),
            balanceWei: balance.toString()
        });
    } catch (error) {
        console.error('Error getting balance:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get available challenges
app.get('/api/challenges', async (req, res) => {
    try {
        const response = await axios.get(`${CONFIG.rustMiner.url}/api/challenges`);
        res.json(response.data);
    } catch (error) {
        console.error('Error getting challenges:', error);
        res.status(500).json({ error: error.message });
    }
});

// Submit challenge answer
app.post('/api/challenges/submit', async (req, res) => {
    try {
        const { challengeId, answer, validatorAddress } = req.body;
        
        // Submit to Rust miner
        const minerResponse = await axios.post(`${CONFIG.rustMiner.url}/api/challenges/submit`, {
            challengeId,
            answer,
            validator: validatorAddress
        });
        
        if (minerResponse.data.success) {
            // Complete challenge on Ethereum
            const answerHash = ethers.keccak256(ethers.toUtf8Bytes(answer));
            const tx = await validatorContract.completeChallenge(challengeId, answerHash);
            await tx.wait();
            
            res.json({
                success: true,
                reward: minerResponse.data.reward,
                blockValidated: minerResponse.data.blockIndex,
                message: 'Challenge completed successfully'
            });
        } else {
            res.status(400).json({
                success: false,
                message: minerResponse.data.message
            });
        }
    } catch (error) {
        console.error('Error submitting challenge:', error);
        res.status(500).json({ error: error.message });
    }
});

// Verify badge
app.post('/api/badges/verify', async (req, res) => {
    try {
        const { tokenId } = req.body;
        
        const tx = await badgeContract.verifyBadge(tokenId);
        const receipt = await tx.wait();
        
        res.json({
            success: true,
            tokenId,
            txHash: receipt.hash,
            message: 'Badge verified successfully'
        });
    } catch (error) {
        console.error('Error verifying badge:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get student dashboard data
app.get('/api/dashboard/:studentId', async (req, res) => {
    try {
        const { studentId } = req.params;
        const { userId, walletAddress } = req.query;
        
        // Get Fabric data
        const { gateway, contract } = await connectToFabric(userId);
        
        const completionsResult = await contract.evaluateTransaction(
            'GetStudentCompletions',
            studentId
        );
        
        const completions = JSON.parse(completionsResult.toString());
        
        await gateway.disconnect();
        
        // Get Ethereum data
        const balance = await skillCoinContract.balanceOf(walletAddress);
        const badgeIds = await badgeContract.getUserBadges(walletAddress);
        
        const badges = await Promise.all(
            badgeIds.map(async (id) => {
                const details = await badgeContract.getBadgeDetails(id);
                return {
                    tokenId: id.toString(),
                    skillName: details.skillName,
                    level: details.level,
                    issuedAt: new Date(Number(details.issuedAt) * 1000).toISOString(),
                    verified: details.verified
                };
            })
        );
        
        // Get active challenges
        const challengesResponse = await axios.get(`${CONFIG.rustMiner.url}/api/challenges`);
        
        res.json({
            studentId,
            walletAddress,
            skillCoinBalance: ethers.formatEther(balance),
            badges,
            completions,
            activeChallenges: challengesResponse.data.challenges || [],
            totalBadges: badges.length,
            totalCompletions: completions.length
        });
    } catch (error) {
        console.error('Error getting dashboard data:', error);
        res.status(500).json({ error: error.message });
    }
});

// BigchainDB integration
async function storeToBigchainDB(data) {
    try {
        const asset = {
            data: {
                type: 'skillcoin_badge',
                ...data
            }
        };
        
        const metadata = {
            timestamp: new Date().toISOString(),
            platform: 'SkillCoin'
        };
        
        // In production, use proper BigchainDB driver
        const response = await axios.post(`${CONFIG.bigchaindb.apiUrl}/api/v1/transactions`, {
            asset,
            metadata
        });
        
        console.log('Stored to BigchainDB:', response.data.id);
        return response.data.id;
    } catch (error) {
        console.error('Error storing to BigchainDB:', error);
        throw error;
    }
}

// Get BigchainDB records for a student
app.get('/api/archive/:studentWallet', async (req, res) => {
    try {
        const { studentWallet } = req.params;
        
        // Query BigchainDB for all records
        const response = await axios.get(
            `${CONFIG.bigchaindb.apiUrl}/api/v1/assets?search=${studentWallet}`
        );
        
        res.json({
            records: response.data,
            count: response.data.length
        });
    } catch (error) {
        console.error('Error querying BigchainDB:', error);
        res.status(500).json({ error: error.message });
    }
});

// Leaderboard
app.get('/api/leaderboard', async (req, res) => {
    try {
        const response = await axios.get(`${CONFIG.rustMiner.url}/api/leaderboard`);
        res.json(response.data);
    } catch (error) {
        console.error('Error getting leaderboard:', error);
        res.status(500).json({ error: error.message });
    }
});

// Initialize and start server
async function startServer() {
    try {
        await initEthereum();
        
        const PORT = process.env.PORT || 3000;
        app.listen(PORT, () => {
            console.log(`SkillCoin API server running on port ${PORT}`);
            console.log(`Ethereum RPC: ${CONFIG.ethereum.rpcUrl}`);
            console.log(`Fabric Channel: ${CONFIG.fabric.channelName}`);
            console.log(`Rust Miner: ${CONFIG.rustMiner.url}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

startServer();

module.exports = app;