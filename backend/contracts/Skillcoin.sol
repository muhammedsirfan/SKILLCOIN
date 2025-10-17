// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * SkillCoinToken - ERC20 reward token for learning activities
 */
contract SkillCoinToken is ERC20, Ownable {
    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18;
    mapping(address => bool) public minters;

    event MinterAdded(address indexed minter);
    event MinterRemoved(address indexed minter);
    event TokensMinted(address indexed to, uint256 amount, string reason);

    constructor() ERC20("SkillCoin", "SKC") {
        minters[msg.sender] = true;
    }

    modifier onlyMinter() {
        require(minters[msg.sender], "Not authorized to mint");
        _;
    }

    function addMinter(address _minter) external onlyOwner {
        minters[_minter] = true;
        emit MinterAdded(_minter);
    }

    function removeMinter(address _minter) external onlyOwner {
        minters[_minter] = false;
        emit MinterRemoved(_minter);
    }

    function mint(address to, uint256 amount, string calldata reason) external onlyMinter {
        require(totalSupply() + amount <= MAX_SUPPLY, "Max supply exceeded");
        _mint(to, amount);
        emit TokensMinted(to, amount, reason);
    }
}

/**
 * SkillBadge - Non-transferable NFTs representing completed courses
 */
contract SkillBadge is ERC721, Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;
    Counters.Counter private _tokenIds;

    struct Badge {
        string skillName;
        string level;
        uint256 issuedAt;
        address institution;
        string metadataURI;
        bytes32 fabricTxHash;
        bool verified;
    }

    mapping(uint256 => Badge) public badges;
    mapping(address => uint256[]) public userBadges;
    mapping(address => bool) public authorizedInstitutions;
    mapping(bytes32 => bool) public usedFabricTxHashes;
    mapping(string => uint256) public levelRewards;

    SkillCoinToken public skillCoinToken;

    event BadgeIssued(uint256 indexed tokenId, address indexed student, string skillName);
    event BadgeVerified(uint256 indexed tokenId, address indexed verifier);

    constructor(address _token) ERC721("SkillBadge", "SBDG") {
        skillCoinToken = SkillCoinToken(_token);

        // Default reward tiers
        levelRewards["Beginner"] = 100 * 10**18;
        levelRewards["Intermediate"] = 300 * 10**18;
        levelRewards["Advanced"] = 500 * 10**18;

        authorizedInstitutions[msg.sender] = true;
    }

    modifier onlyAuthorizedInstitution() {
        require(authorizedInstitutions[msg.sender], "Institution not authorized");
        _;
    }

    function authorizeInstitution(address inst) external onlyOwner {
        authorizedInstitutions[inst] = true;
    }

    function revokeInstitution(address inst) external onlyOwner {
        authorizedInstitutions[inst] = false;
    }

    function issueBadge(
        address student,
        string calldata skillName,
        string calldata level,
        string calldata metadataURI,
        bytes32 fabricTxHash
    ) external onlyAuthorizedInstitution nonReentrant returns (uint256) {
        require(!usedFabricTxHashes[fabricTxHash], "Fabric transaction reused");
        _tokenIds.increment();
        uint256 newId = _tokenIds.current();

        _safeMint(student, newId);

        badges[newId] = Badge({
            skillName: skillName,
            level: level,
            issuedAt: block.timestamp,
            institution: msg.sender,
            metadataURI: metadataURI,
            fabricTxHash: fabricTxHash,
            verified: false
        });

        userBadges[student].push(newId);
        usedFabricTxHashes[fabricTxHash] = true;

        // Reward student
        uint256 reward = levelRewards[level];
        if (reward > 0) {
            skillCoinToken.mint(student, reward, string(abi.encodePacked("Badge: ", skillName)));
        }

        emit BadgeIssued(newId, student, skillName);
        return newId;
    }

    function verifyBadge(uint256 tokenId) external onlyOwner {
        require(_exists(tokenId), "Badge does not exist");
        badges[tokenId].verified = true;
        address ownerAddr = ownerOf(tokenId);
        skillCoinToken.mint(ownerAddr, 50 * 10**18, "Verification bonus");
        emit BadgeVerified(tokenId, msg.sender);
    }

    function _transfer(address from, address, uint256) internal pure override {
        require(from == address(0), "Non-transferable");
    }

    function approve(address, uint256) public pure override {
        revert("Non-transferable");
    }

    function setApprovalForAll(address, bool) public pure override {
        revert("Non-transferable");
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        require(_exists(tokenId), "Badge does not exist");
        return badges[tokenId].metadataURI;
    }
}

/**
 * MiningValidator - On-chain validation logic for gameified challenges
 */
contract MiningValidator is Ownable, ReentrancyGuard {
    SkillCoinToken public skillCoinToken;
    SkillBadge public skillBadge;

    struct Challenge {
        uint256 id;
        string challengeType;
        uint256 difficulty;
        uint256 reward;
        bool completed;
        address validator;
    }

    mapping(uint256 => Challenge) public challenges;
    mapping(address => uint256[]) public validatorHistory;
    uint256 public challengeCounter;

    event ChallengeCreated(uint256 id, string challengeType, uint256 reward);
    event ChallengeCompleted(uint256 id, address validator, uint256 reward);

    constructor(address _token, address _badge) {
        skillCoinToken = SkillCoinToken(_token);
        skillBadge = SkillBadge(_badge);
    }

    function createChallenge(string calldata challengeType, uint256 difficulty) external onlyOwner {
        challengeCounter++;
        uint256 reward = (difficulty * 50) * 10**18;
        challenges[challengeCounter] = Challenge({
            id: challengeCounter,
            challengeType: challengeType,
            difficulty: difficulty,
            reward: reward,
            completed: false,
            validator: address(0)
        });
        emit ChallengeCreated(challengeCounter, challengeType, reward);
    }

    function completeChallenge(uint256 id) external nonReentrant {
        Challenge storage c = challenges[id];
        require(!c.completed, "Already completed");
        c.completed = true;
        c.validator = msg.sender;
        validatorHistory[msg.sender].push(id);
        skillCoinToken.mint(msg.sender, c.reward, "Challenge completed");
        emit ChallengeCompleted(id, msg.sender, c.reward);
    }
}
