
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract VotingSystem {

    address public admin;
    bool public votingOpen;
    bool public electionEnded;

    struct Candidate {
        uint256 id;
        string name;
        uint256 voteCount;
    }

    Candidate[] public candidates;

    mapping(address => bool) public authorizedVoters;
    mapping(address => bool) public hasVoted;

    uint256 public totalVotes;

    event CandidateAdded(uint256 id, string name);
    event VoterAuthorized(address voter);
    event VotingStarted();
    event VoteCast(address voter, uint256 candidateId);
    event VotingEnded();

    constructor() {
        admin = msg.sender;
    }

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin allowed");
        _;
    }

    // Register a candidate
    function addCandidate(string memory _name)
        public onlyAdmin
    {
        require(!votingOpen, "Voting already open");
        require(!electionEnded, "Election ended");
        require(bytes(_name).length > 0, "Name required");

        uint256 id = candidates.length;

        candidates.push(Candidate(id, _name, 0));

        emit CandidateAdded(id, _name);
    }

    // Authorize an eligible voter
    function authorizeVoter(address _voter)
        public onlyAdmin
    {
        require(!votingOpen, "Voting already open");
        require(!electionEnded, "Election ended");
        require(_voter != address(0), "Invalid address");

        authorizedVoters[_voter] = true;

        emit VoterAuthorized(_voter);
    }

    // Open the election
    function startVoting() public onlyAdmin {
        require(!votingOpen, "Voting already open");
        require(!electionEnded, "Election ended");
        require(candidates.length >= 2, "Minimum two candidates");

        votingOpen = true;

        emit VotingStarted();
    }

    // Cast a vote
    function vote(uint256 _candidateId) public {
        require(votingOpen, "Voting is closed");
        require(authorizedVoters[msg.sender], "Not authorized");
        require(!hasVoted[msg.sender], "Already voted");
        require(_candidateId < candidates.length, "Invalid candidate");

        hasVoted[msg.sender] = true;
        candidates[_candidateId].voteCount++;
        totalVotes++;

        emit VoteCast(msg.sender, _candidateId);
    }

    // Close the election
    function endVoting() public onlyAdmin {
        require(votingOpen, "Voting is not open");

        votingOpen = false;
        electionEnded = true;

        emit VotingEnded();
    }

    // Retrieve all candidates
    function getCandidates()
        public view returns (Candidate[] memory)
    {
        return candidates;
    }

    // Retrieve election results
    function getResults()
        public view returns (Candidate[] memory)
    {
        return candidates;
    }

    // Get the number of candidates
    function getCandidateCount()
        public view returns (uint256)
    {
        return candidates.length;
    }

    // Check voter eligibility
    function checkVoter(address _voter)
        public view returns (bool, bool)
    {
        return (
            authorizedVoters[_voter],
            hasVoted[_voter]
        );
    }
}
