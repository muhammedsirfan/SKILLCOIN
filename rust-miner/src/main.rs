use actix_web::{web, App, HttpResponse, HttpServer, Responder};
use actix_cors::Cors;
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use std::collections::HashMap;

mod miner; // The gamified miner module we created earlier
use miner::{GamifiedMiner, BlockData, Challenge};

#[derive(Debug, Serialize, Deserialize)]
struct CreateBlockRequest {
    block_data: BlockData,
}

#[derive(Debug, Serialize, Deserialize)]
struct CreateBlockResponse {
    success: bool,
    block_index: u64,
    challenge_id: u64,
    challenge: Challenge,
}

#[derive(Debug, Serialize, Deserialize)]
struct SubmitChallengeRequest {
    challenge_id: u64,
    answer: String,
    validator: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct SubmitChallengeResponse {
    success: bool,
    message: String,
    reward: Option<u64>,
    block_index: Option<u64>,
}

#[derive(Debug, Serialize, Deserialize)]
struct LeaderboardEntry {
    validator: String,
    score: u64,
    rank: usize,
}

#[derive(Debug, Serialize, Deserialize)]
struct LeaderboardResponse {
    leaderboard: Vec<LeaderboardEntry>,
}

#[derive(Debug, Serialize, Deserialize)]
struct ChallengesResponse {
    challenges: Vec<ChallengeWithId>,
}

#[derive(Debug, Serialize, Deserialize)]
struct ChallengeWithId {
    id: u64,
    challenge_type: String,
    difficulty: u32,
    question: String,
    options: Vec<String>,
    reward: u64,
    time_limit: u64,
}

struct AppState {
    miner: Mutex<GamifiedMiner>,
}

// Health check endpoint
async fn health_check() -> impl Responder {
    HttpResponse::Ok().json(serde_json::json!({
        "status": "ok",
        "service": "SkillCoin Gamified Miner"
    }))
}

// Create a new block and challenge
async fn create_challenge(
    data: web::Json<CreateBlockRequest>,
    state: web::Data<AppState>,
) -> impl Responder {
    let mut miner = state.miner.lock().unwrap();
    
    let block_index = miner.add_pending_block(data.block_data.clone());
    
    match miner.create_challenge_for_block(block_index) {
        Some(challenge) => {
            let challenge_id = challenge.id;
            let challenge_type = format!("{:?}", challenge.challenge_type);
            
            HttpResponse::Ok().json(CreateBlockResponse {
                success: true,
                block_index,
                challenge_id,
                challenge,
            })
        }
        None => HttpResponse::InternalServerError().json(serde_json::json!({
            "success": false,
            "error": "Failed to create challenge"
        })),
    }
}

// Get all available challenges
async fn get_challenges(state: web::Data<AppState>) -> impl Responder {
    let miner = state.miner.lock().unwrap();
    
    let mut challenges_vec = Vec::new();
    
    for (id, challenge) in miner.challenges.iter() {
        // Only return uncompleted challenges
        let is_completed = miner.blockchain.iter().any(|block| {
            block.challenge_id == Some(*id)
        });
        
        if !is_completed {
            challenges_vec.push(ChallengeWithId {
                id: challenge.id,
                challenge_type: format!("{:?}", challenge.challenge_type),
                difficulty: challenge.difficulty,
                question: challenge.question.clone(),
                options: challenge.options.clone(),
                reward: challenge.reward,
                time_limit: challenge.time_limit,
            });
        }
    }
    
    HttpResponse::Ok().json(ChallengesResponse {
        challenges: challenges_vec,
    })
}

// Submit a challenge answer
async fn submit_challenge(
    data: web::Json<SubmitChallengeRequest>,
    state: web::Data<AppState>,
) -> impl Responder {
    let mut miner = state.miner.lock().unwrap();
    
    // Find the block index for this challenge
    let block_index = match miner.pending_blocks.iter().find(|b| {
        // In production, maintain a mapping of challenges to blocks
        true // Simplified for this example
    }) {
        Some(block) => block.index,
        None => {
            return HttpResponse::BadRequest().json(SubmitChallengeResponse {
                success: false,
                message: "Block not found for this challenge".to_string(),
                reward: None,
                block_index: None,
            });
        }
    };
    
    match miner.validate_with_challenge(
        block_index,
        data.challenge_id,
        &data.answer,
        data.validator.clone(),
    ) {
        Ok(block) => {
            let challenge = miner.challenges.get(&data.challenge_id).unwrap();
            
            HttpResponse::Ok().json(SubmitChallengeResponse {
                success: true,
                message: "Challenge completed successfully! Block validated.".to_string(),
                reward: Some(challenge.reward),
                block_index: Some(block.index),
            })
        }
        Err(error) => HttpResponse::BadRequest().json(SubmitChallengeResponse {
            success: false,
            message: error,
            reward: None,
            block_index: None,
        }),
    }
}

// Get leaderboard
async fn get_leaderboard(state: web::Data<AppState>) -> impl Responder {
    let miner = state.miner.lock().unwrap();
    let leaderboard_data = miner.get_leaderboard();
    
    let leaderboard: Vec<LeaderboardEntry> = leaderboard_data
        .into_iter()
        .enumerate()
        .map(|(index, (validator, score))| LeaderboardEntry {
            validator,
            score,
            rank: index + 1,
        })
        .collect();
    
    HttpResponse::Ok().json(LeaderboardResponse { leaderboard })
}

// Get validator score
async fn get_validator_score(
    validator: web::Path<String>,
    state: web::Data<AppState>,
) -> impl Responder {
    let miner = state.miner.lock().unwrap();
    let score = miner.get_validator_score(&validator);
    
    HttpResponse::Ok().json(serde_json::json!({
        "validator": validator.as_str(),
        "score": score
    }))
}

// Get blockchain status
async fn get_blockchain_status(state: web::Data<AppState>) -> impl Responder {
    let miner = state.miner.lock().unwrap();
    
    HttpResponse::Ok().json(serde_json::json!({
        "block_count": miner.blockchain.len(),
        "pending_blocks": miner.pending_blocks.len(),
        "active_challenges": miner.challenges.len(),
        "is_valid": miner.is_chain_valid(),
        "difficulty": miner.difficulty
    }))
}

// Get block details
async fn get_block(
    block_index: web::Path<u64>,
    state: web::Data<AppState>,
) -> impl Responder {
    let miner = state.miner.lock().unwrap();
    
    let block = miner.blockchain.iter().find(|b| b.index == *block_index);
    
    match block {
        Some(b) => HttpResponse::Ok().json(b),
        None => HttpResponse::NotFound().json(serde_json::json!({
            "error": "Block not found"
        })),
    }
}

// Get challenge details
async fn get_challenge(
    challenge_id: web::Path<u64>,
    state: web::Data<AppState>,
) -> impl Responder {
    let miner = state.miner.lock().unwrap();
    
    match miner.challenges.get(&challenge_id) {
        Some(challenge) => HttpResponse::Ok().json(ChallengeWithId {
            id: challenge.id,
            challenge_type: format!("{:?}", challenge.challenge_type),
            difficulty: challenge.difficulty,
            question: challenge.question.clone(),
            options: challenge.options.clone(),
            reward: challenge.reward,
            time_limit: challenge.time_limit,
        }),
        None => HttpResponse::NotFound().json(serde_json::json!({
            "error": "Challenge not found"
        })),
    }
}

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    println!("🚀 Starting SkillCoin Gamified Miner HTTP API...");
    
    let miner = GamifiedMiner::new();
    let app_state = web::Data::new(AppState {
        miner: Mutex::new(miner),
    });
    
    let port = std::env::var("PORT").unwrap_or_else(|_| "3001".to_string());
    let bind_address = format!("127.0.0.1:{}", port);
    
    println!("✅ Miner initialized with genesis block");
    println!("🌐 Server starting on http://{}", bind_address);
    
    HttpServer::new(move || {
        let cors = Cors::default()
            .allow_any_origin()
            .allow_any_method()
            .allow_any_header();
        
        App::new()
            .wrap(cors)
            .app_data(app_state.clone())
            .route("/api/health", web::get().to(health_check))
            .route("/api/challenges/create", web::post().to(create_challenge))
            .route("/api/challenges", web::get().to(get_challenges))
            .route("/api/challenges/{id}", web::get().to(get_challenge))
            .route("/api/challenges/submit", web::post().to(submit_challenge))
            .route("/api/leaderboard", web::get().to(get_leaderboard))
            .route("/api/validators/{validator}/score", web::get().to(get_validator_score))
            .route("/api/blockchain/status", web::get().to(get_blockchain_status))
            .route("/api/blocks/{index}", web::get().to(get_block))
    })
    .bind(&bind_address)?
    .run()
    .await
}