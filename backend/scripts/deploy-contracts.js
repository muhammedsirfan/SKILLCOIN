const hre = require("hardhat");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

async function main() {
  console.log("🚀 Deploying SkillCoin smart contracts...\n");

  await hre.run("compile");
  const [deployer] = await hre.ethers.getSigners();
  console.log(`Deployer address: ${deployer.address}`);

  // 1. SkillCoinToken
  const Token = await hre.ethers.getContractFactory("SkillCoinToken");
  const token = await Token.deploy();
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log(`✅ SkillCoinToken deployed at: ${tokenAddress}`);

  // 2. SkillBadge
  const Badge = await hre.ethers.getContractFactory("SkillBadge");
  const badge = await Badge.deploy(tokenAddress);
  await badge.waitForDeployment();
  const badgeAddress = await badge.getAddress();
  console.log(`✅ SkillBadge deployed at: ${badgeAddress}`);

  // 3. MiningValidator
  const Validator = await hre.ethers.getContractFactory("MiningValidator");
  const validator = await Validator.deploy(tokenAddress, badgeAddress);
  await validator.waitForDeployment();
  const validatorAddress = await validator.getAddress();
  console.log(`✅ MiningValidator deployed at: ${validatorAddress}\n`);

  // Save results
  const envPath = path.join(__dirname, "../.env");
  const envContent = `SKILLCOIN_ADDRESS=${tokenAddress}\nBADGE_ADDRESS=${badgeAddress}\nVALIDATOR_ADDRESS=${validatorAddress}\n`;
  fs.writeFileSync(envPath, envContent);

  console.log("📝 Contract addresses saved to backend/.env");
  console.log("🎉 Deployment successful!");
}

main().catch((err) => {
  console.error("❌ Deployment failed:", err);
  process.exit(1);
});
