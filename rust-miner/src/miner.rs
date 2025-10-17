use serde::{Deserialize, Serialize};
use sha2::{Sha256, Digest};
use std::time::{SystemTime, UNIX_EPOCH};
use std::collections::HashMap;
use rand::Rng;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Block {
    pub index: u64,
    pub timestamp: u64,
    pub data: BlockData,
    pub previous_hash: String,
    pub hash: String,
    pub nonce: u64,
    pub difficulty: u32,
    pub validator: Option<String>,
    pub challenge_id: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BlockData {
    pub transaction_type: String,
    pub badge_id: Option<u64>,
    pub student_address: String,
    pub skill_name: String,
    pub level: String,
    pub institution: String,
    pub fabric_tx_hash: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Challenge {
    pub id: u64,
    pub challenge_type: ChallengeType,
    pub difficulty: u32,
    pub question: String,
    pub correct_answer: String,
    pub options: Vec<String>,
    pub reward: u64,
    pub time_limit: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ChallengeType {
    Quiz,
    CodeReview,
    Algorithm,
    Puzzle,
}

pub struct GamifiedMiner {
    pub blockchain: Vec<Block>,
    pub pending_blocks: Vec<Block>,
    pub challenges: HashMap<u64, Challenge>,
    pub validator_scores: HashMap<String, u64>,
    pub difficulty: u32,
}

impl GamifiedMiner {
    pub fn new() -> Self {
        let mut miner = GamifiedMiner {
            blockchain: Vec::new(),
            pending_blocks: Vec::new(),
            challenges: HashMap::new(),
            validator_scores: HashMap::new(),
            difficulty: 2,
        };
        
        // Create genesis block
        let genesis = Block {
            index: 0,
            timestamp: get_current_timestamp(),
            data: BlockData {
                transaction_type: "genesis".to_string(),
                badge_id: None,
                student_address: "0x0000000000000000000000000000000000000000".to_string(),
                skill_name: "Genesis".to_string(),
                level: "System".to_string(),
                institution: "SkillCoin".to_string(),
                fabric_tx_hash: "0x0".to_string(),
            },
            previous_hash: "0".to_string(),
            hash: String::new(),
            nonce: 0,
            difficulty: 0,
            validator: None,
            challenge_id: None,
        };
        
        let genesis_with_hash = miner.calculate_hash(&genesis);
        miner.blockchain.push(genesis_with_hash);
        miner
    }

    pub fn add_pending_block(&mut self, data: BlockData) -> u64 {
        let previous_block = self.blockchain.last().unwrap();
        let block = Block {
            index: previous_block.index + 1,
            timestamp: get_current_timestamp(),
            data,
            previous_hash: previous_block.hash.clone(),
            hash: String::new(),
            nonce: 0,
            difficulty: self.difficulty,
            validator: None,
            challenge_id: None,
        };
        
        self.pending_blocks.push(block);
        previous_block.index + 1
    }

    pub fn create_challenge_for_block(&mut self, block_index: u64) -> Option<Challenge> {
        if let Some(block) = self.pending_blocks.iter().find(|b| b.index == block_index) {
            let challenge_id = self.challenges.len() as u64 + 1;
            let challenge = self.generate_challenge(challenge_id, &block.data);
            self.challenges.insert(challenge_id, challenge.clone());
            Some(challenge)
        } else {
            None
        }
    }

    fn generate_challenge(&self, id: u64, block_data: &BlockData) -> Challenge {
        let mut rng = rand::thread_rng();
        let difficulty = rng.gen_range(1..=3);
        
        match rng.gen_range(0..3) {
            0 => self.generate_quiz_challenge(id, difficulty, block_data),
            1 => self.generate_code_review_challenge(id, difficulty, block_data),
            _ => self.generate_algorithm_challenge(id, difficulty, block_data),
        }
    }

    fn generate_quiz_challenge(&self, id: u64, difficulty: u32, block_data: &BlockData) -> Challenge {
        let questions = vec![
            (
                format!("What skill level is being certified in this badge for {}?", block_data.skill_name),
                block_data.level.clone(),
                vec!["Beginner".to_string(), "Intermediate".to_string(), "Advanced".to_string(), "Expert".to_string()],
            ),
            (
                "What is the primary purpose of blockchain in education?".to_string(),
                "Immutable credential verification".to_string(),
                vec![
                    "Immutable credential verification".to_string(),
                    "Storing large files".to_string(),
                    "Social networking".to_string(),
                    "Gaming only".to_string(),
                ],
            ),
            (
                "Which consensus mechanism does SkillCoin use?".to_string(),
                "Gamified Proof of Knowledge".to_string(),
                vec![
                    "Proof of Work".to_string(),
                    "Proof of Stake".to_string(),
                    "Gamified Proof of Knowledge".to_string(),
                    "Proof of Authority".to_string(),
                ],
            ),
        ];
        
        let mut rng = rand::thread_rng();
        let (question, answer, mut options) = questions[rng.gen_range(0..questions.len())].clone();
        
        // Shuffle options
        for i in (1..options.len()).rev() {
            let j = rng.gen_range(0..=i);
            options.swap(i, j);
        }

        Challenge {
            id,
            challenge_type: ChallengeType::Quiz,
            difficulty,
            question,
            correct_answer: answer,
            options,
            reward: difficulty as u64 * 25,
            time_limit: 300, // 5 minutes
        }
    }

    fn generate_code_review_challenge(&self, id: u64, difficulty: u32, _block_data: &BlockData) -> Challenge {
        let code_samples = vec![
            (
                "Review this Solidity function for security issues:\n\nfunction transfer(address to, uint amount) public {\n    balances[to] += amount;\n    balances[msg.sender] -= amount;\n}",
                "Missing underflow check".to_string(),
                vec![
                    "Missing underflow check".to_string(),
                    "Perfect code".to_string(),
                    "Wrong syntax".to_string(),
                    "Gas inefficient".to_string(),
                ],
            ),
            (
                "What's wrong with this badge minting logic?\n\nfunction mint(address to) public {\n    _mint(to, tokenId++);\n}",
                "No access control".to_string(),
                vec![
                    "No access control".to_string(),
                    "Nothing wrong".to_string(),
                    "Incorrect incrementing".to_string(),
                    "Missing event".to_string(),
                ],
            ),
        ];

        let mut rng = rand::thread_rng();
        let (question, answer, mut options) = code_samples[rng.gen_range(0..code_samples.len())].clone();
        
        for i in (1..options.len()).rev() {
            let j = rng.gen_range(0..=i);
            options.swap(i, j);
        }

        Challenge {
            id,
            challenge_type: ChallengeType::CodeReview,
            difficulty,
            question,
            correct_answer: answer,
            options,
            reward: difficulty as u64 * 50,
            time_limit: 600, // 10 minutes
        }
    }

    fn generate_algorithm_challenge(&self, id: u64, difficulty: u32, _block_data: &BlockData) -> Challenge {
        let algorithms = vec![
            (
                "What is the time complexity of binary search?".to_string(),
                "O(log n)".to_string(),
                vec!["O(n)".to_string(), "O(log n)".to_string(), "O(n^2)".to_string(), "O(1)".to_string()],
            ),
            (
                "Which data structure is best for implementing a priority queue?".to_string(),
                "Heap".to_string(),
                vec!["Array".to_string(), "Linked List".to_string(), "Heap".to_string(), "Stack".to_string()],
            ),
        ];

        let mut rng = rand::thread_rng();
        let (question, answer, mut options) = algorithms[rng.gen_range(0..algorithms.len())].clone();
        
        for i in (1..options.len()).rev() {
            let j = rng.gen_range(0..=i);
            options.swap(i, j);
        }

        Challenge {
            id,
            challenge_type: ChallengeType::Algorithm,
            difficulty,
            question,
            correct_answer: answer,
            options,
            reward: difficulty as u64 * 35,
            time_limit: 480, // 8 minutes
        }
    }

    pub fn validate_with_challenge(
        &mut self,
        block_index: u64,
        challenge_id: u64,
        answer: &str,
        validator: String,
    ) -> Result<Block, String> {
        let challenge = self.challenges.get(&challenge_id)
            .ok_or("Challenge not found")?;

        if answer != challenge.correct_answer {
            return Err("Incorrect answer".to_string());
        }

        let mut block_idx = None;
        for (idx, block) in self.pending_blocks.iter().enumerate() {
            if block.index == block_index {
                block_idx = Some(idx);
                break;
            }
        }

        let block_idx = block_idx.ok_or("Block not found")?;
        let mut block = self.pending_blocks.remove(block_idx);

        // Perform proof of work with reduced difficulty since challenge was solved
        block = self.mine_block(block);
        block.validator = Some(validator.clone());
        block.challenge_id = Some(challenge_id);

        // Update validator score
        let score = self.validator_scores.entry(validator.clone()).or_insert(0);
        *score += challenge.reward;

        // Add to blockchain
        self.blockchain.push(block.clone());

        Ok(block)
    }

    fn mine_block(&self, mut block: Block) -> Block {
        let target = "0".repeat(block.difficulty as usize);
        
        loop {
            block.nonce += 1;
            let hash = self.calculate_hash(&block);
            
            if hash.starts_with(&target) {
                block.hash = hash;
                break;
            }
        }
        
        block
    }

    fn calculate_hash(&self, block: &Block) -> String {
        let data = format!(
            "{}{}{}{}{}",
            block.index,
            block.timestamp,
            serde_json::to_string(&block.data).unwrap(),
            block.previous_hash,
            block.nonce
        );
        
        let mut hasher = Sha256::new();
        hasher.update(data.as_bytes());
        format!("{:x}", hasher.finalize())
    }

    pub fn is_chain_valid(&self) -> bool {
        for i in 1..self.blockchain.len() {
            let current = &self.blockchain[i];
            let previous = &self.blockchain[i - 1];

            // Verify hash
            if current.hash != self.calculate_hash(current) {
                return false;
            }

            // Verify link
            if current.previous_hash != previous.hash {
                return false;
            }

            // Verify difficulty
            let target = "0".repeat(current.difficulty as usize);
            if !current.hash.starts_with(&target) {
                return false;
            }
        }
        true
    }

    pub fn get_validator_score(&self, validator: &str) -> u64 {
        *self.validator_scores.get(validator).unwrap_or(&0)
    }

    pub fn get_leaderboard(&self) -> Vec<(String, u64)> {
        let mut leaderboard: Vec<(String, u64)> = self.validator_scores
            .iter()
            .map(|(k, v)| (k.clone(), *v))
            .collect();
        
        leaderboard.sort_by(|a, b| b.1.cmp(&a.1));
        leaderboard
    }
}

fn get_current_timestamp() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_blockchain_creation() {
        let miner = GamifiedMiner::new();
        assert_eq!(miner.blockchain.len(), 1);
        assert!(miner.is_chain_valid());
    }

    #[test]
    fn test_add_block() {
        let mut miner = GamifiedMiner::new();
        
        let data = BlockData {
            transaction_type: "badge_issuance".to_string(),
            badge_id: Some(1),
            student_address: "0x1234".to_string(),
            skill_name: "Rust Programming".to_string(),
            level: "Advanced".to_string(),
            institution: "Tech Institute".to_string(),
            fabric_tx_hash: "0xabcd".to_string(),
        };
        
        miner.add_pending_block(data);
        assert_eq!(miner.pending_blocks.len(), 1);
    }

    #[test]
    fn test_challenge_generation() {
        let mut miner = GamifiedMiner::new();
        
        let data = BlockData {
            transaction_type: "badge_issuance".to_string(),
            badge_id: Some(1),
            student_address: "0x1234".to_string(),
            skill_name: "Blockchain".to_string(),
            level: "Intermediate".to_string(),
            institution: "Blockchain Academy".to_string(),
            fabric_tx_hash: "0xabcd".to_string(),
        };
        
        let block_index = miner.add_pending_block(data);
        let challenge = miner.create_challenge_for_block(block_index);
        
        assert!(challenge.is_some());
    }
}