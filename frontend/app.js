
// ========================================
// UNIVOTE DAPP - FRONTEND JAVASCRIPT
// ========================================

// IMPORTANT: Replace this with your NEW deployed contract address.
const CONTRACT_ADDRESS = "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0";

const ABI_FILE = "./VotingSystem.json";

let provider;
let signer;
let contract;
let currentAccount;
let isAdmin = false;

// HTML elements
const connectButton = document.getElementById("connectWallet");
const walletAddress = document.getElementById("walletAddress");
const message = document.getElementById("message");

const candidateCount = document.getElementById("candidateCount");
const totalVotes = document.getElementById("totalVotes");
const electionStatus = document.getElementById("electionStatus");

const candidateName = document.getElementById("candidateName");
const addCandidateButton = document.getElementById("addCandidate");

const voterAddress = document.getElementById("voterAddress");
const authorizeVoterButton = document.getElementById("authorizeVoter");

const startVotingButton = document.getElementById("startVoting");
const endVotingButton = document.getElementById("endVoting");

const candidateList = document.getElementById("candidateList");
const results = document.getElementById("results");
const refreshResultsButton = document.getElementById("refreshResults");

const transactionHash = document.getElementById("transactionHash");

// Display messages
function showMessage(text, type = "error") {
    if (!message) return;

    message.textContent = text;
    message.style.display = "block";
    message.style.backgroundColor =
        type === "success" ? "#d4edda" : "#f8d7da";
    message.style.color =
        type === "success" ? "#155724" : "#721c24";
}

// Extract useful blockchain errors
function getError(error) {
    return error.shortMessage ||
        error.reason ||
        error.info?.error?.message ||
        error.message ||
        "An unexpected error occurred.";
}

// Check required HTML elements
function updateTransaction(hash) {
    if (transactionHash) {
        transactionHash.textContent = hash;
    }
}

// Load the smart contract ABI
async function loadABI() {
    const response = await fetch(ABI_FILE);

    if (!response.ok) {
        throw new Error("Cannot load VotingSystem.json. Check the frontend folder.");
    }

    const artifact = await response.json();

    if (!artifact.abi) {
        throw new Error("The ABI was not found in VotingSystem.json.");
    }

    return artifact.abi;
}

// Connect MetaMask
async function connectWallet() {
    try {
        if (!window.ethereum) {
            throw new Error(
                "MetaMask was not detected. Open UniVote inside the MetaMask browser."
            );
        }

        showMessage("Connecting wallet...", "success");

        const accounts = await window.ethereum.request({
            method: "eth_requestAccounts"
        });

        if (!accounts.length) {
            throw new Error("No wallet account was selected.");
        }

        provider = new ethers.BrowserProvider(window.ethereum);

        const network = await provider.getNetwork();

        if (network.chainId !== 31337n) {
            throw new Error(
                "Please select Hardhat Local network (Chain ID 31337)."
            );
        }

        signer = await provider.getSigner();
        currentAccount = await signer.getAddress();

        if (
            !ethers.isAddress(CONTRACT_ADDRESS) ||
            CONTRACT_ADDRESS === "PASTE_YOUR_NEW_CONTRACT_ADDRESS_HERE"
        ) {
            throw new Error("Please update CONTRACT_ADDRESS in app.js.");
        }

        const code = await provider.getCode(CONTRACT_ADDRESS);

        if (code === "0x") {
            throw new Error(
                "No smart contract found at this address. Please redeploy and update the address."
            );
        }

        const abi = await loadABI();

        contract = new ethers.Contract(
            CONTRACT_ADDRESS,
            abi,
            signer
        );

        if (walletAddress) {
            walletAddress.textContent = "Connected: " + currentAccount;
        }

        if (connectButton) {
            connectButton.textContent = "Wallet Connected";
        }

        await checkAdmin();
        await loadDashboard();
        await loadCandidates();

        showMessage("Wallet connected successfully!", "success");

    } catch (error) {
        console.error("Wallet connection error:", error);
        showMessage(getError(error));
    }
}

// Check whether the connected account is the administrator
async function checkAdmin() {
    try {
        const adminAddress = await contract.admin();

        isAdmin =
            adminAddress.toLowerCase() === currentAccount.toLowerCase();

        if (addCandidateButton) {
            addCandidateButton.disabled = !isAdmin;
        }

        if (authorizeVoterButton) {
            authorizeVoterButton.disabled = !isAdmin;
        }

        if (startVotingButton) {
            startVotingButton.disabled = !isAdmin;
        }

        if (endVotingButton) {
            endVotingButton.disabled = !isAdmin;
        }

        if (!isAdmin) {
            showMessage(
                "Wallet connected, but this account is not the election administrator."
            );
        }

    } catch (error) {
        console.error("Admin check failed:", error);
    }
}

// Load dashboard information
async function loadDashboard() {
    try {
        const count = await contract.getCandidateCount();
        const votes = await contract.totalVotes();
        const open = await contract.votingOpen();
        const ended = await contract.electionEnded();

        if (candidateCount) {
            candidateCount.textContent = count.toString();
        }

        if (totalVotes) {
            totalVotes.textContent = votes.toString();
        }

        if (electionStatus) {
            electionStatus.textContent = ended
                ? "Election Ended"
                : open
                    ? "Voting Open"
                    : "Voting Not Started";
        }

    } catch (error) {
        console.error("Dashboard error:", error);
        showMessage(getError(error));
    }
}

// Load candidates and voting buttons
async function loadCandidates() {
    try {
        const candidates = await contract.getCandidates();

        if (candidateList) {
            candidateList.innerHTML = "";
        }

        if (results) {
            results.innerHTML = "";
        }

        if (candidates.length === 0) {
            if (candidateList) {
                candidateList.textContent = "No candidates registered yet.";
            }

            return;
        }

        const open = await contract.votingOpen();

        const voterInfo = await contract.checkVoter(currentAccount);
        const authorized = voterInfo[0];
        const alreadyVoted = voterInfo[1];

        candidates.forEach((candidate) => {
            const id = candidate.id.toString();
            const name = candidate.name;
            const votes = candidate.voteCount.toString();

            // Candidate display
            if (candidateList) {
                const item = document.createElement("div");
                item.className = "candidate";

                const title = document.createElement("h3");
                title.textContent = name;

                const voteButton = document.createElement("button");
                voteButton.textContent = "Vote for " + name;
                voteButton.disabled =
                    !open || !authorized || alreadyVoted;

                voteButton.addEventListener("click", () => {
                    castVote(id);
                });

                item.appendChild(title);

                if (open && authorized && !alreadyVoted) {
                    item.appendChild(voteButton);
                } else if (!authorized) {
                    const note = document.createElement("p");
                    note.textContent = "You are not authorized to vote.";
                    item.appendChild(note);
                } else if (alreadyVoted) {
                    const note = document.createElement("p");
                    note.textContent = "You have already voted.";
                    item.appendChild(note);
                } else {
                    const note = document.createElement("p");
                    note.textContent = "Voting is not open.";
                    item.appendChild(note);
                }

                candidateList.appendChild(item);
            }

            // Election results
            if (results) {
                const resultItem = document.createElement("p");
                resultItem.textContent =
                    name + " - " + votes + " votes";

                results.appendChild(resultItem);
            }
        });

    } catch (error) {
        console.error("Candidate loading error:", error);
        showMessage(getError(error));
    }
}

// Add a candidate
async function addCandidate() {
    try {
        if (!isAdmin) {
            throw new Error("Only the administrator can add candidates.");
        }

        const name = candidateName.value.trim();

        if (!name) {
            throw new Error("Please enter a candidate name.");
        }

        showMessage("Adding candidate...", "success");

        const tx = await contract.addCandidate(name);

        updateTransaction(tx.hash);

        await tx.wait();

        candidateName.value = "";

        showMessage("Candidate added successfully!", "success");

        await loadDashboard();
        await loadCandidates();

    } catch (error) {
        console.error("Add candidate error:", error);
        showMessage(getError(error));
    }
}

// Authorize a voter
async function authorizeVoter() {
    try {
        if (!isAdmin) {
            throw new Error(
                "Only the administrator can authorize voters."
            );
        }

        const address = voterAddress.value.trim();

        if (!ethers.isAddress(address)) {
            throw new Error(
                "Please enter a valid Ethereum wallet address."
            );
        }

        if (address === ethers.ZeroAddress) {
            throw new Error("The zero address cannot be authorized.");
        }

        showMessage("Authorizing voter...", "success");

        const tx = await contract.authorizeVoter(address);

        updateTransaction(tx.hash);

        await tx.wait();

        voterAddress.value = "";

        showMessage("Voter authorized successfully!", "success");

        await loadCandidates();

    } catch (error) {
        console.error("Authorization error:", error);
        showMessage(getError(error));
    }
}

// Cast a vote
async function castVote(candidateId) {
    try {
        showMessage("Submitting your vote...", "success");

        const tx = await contract.vote(candidateId);

        updateTransaction(tx.hash);

        await tx.wait();

        showMessage("Your vote was recorded successfully!", "success");

        await loadDashboard();
        await loadCandidates();

    } catch (error) {
        console.error("Voting error:", error);
        showMessage(getError(error));
    }
}

// Start election
async function startVoting() {
    try {
        if (!isAdmin) {
            throw new Error("Only the administrator can start voting.");
        }

        showMessage("Starting election...", "success");

        const tx = await contract.startVoting();

        updateTransaction(tx.hash);

        await tx.wait();

        showMessage("Voting has started!", "success");

        await loadDashboard();
        await loadCandidates();

    } catch (error) {
        console.error("Start voting error:", error);
        showMessage(getError(error));
    }
}

// End election
async function endVoting() {
    try {
        if (!isAdmin) {
            throw new Error("Only the administrator can end voting.");
        }

        showMessage("Ending election...", "success");

        const tx = await contract.endVoting();

        updateTransaction(tx.hash);

        await tx.wait();

        showMessage("Election ended successfully!", "success");

        await loadDashboard();
        await loadCandidates();

    } catch (error) {
        console.error("End voting error:", error);
        showMessage(getError(error));
    }
}

// Refresh election results
async function refreshResults() {
    try {
        await loadDashboard();
        await loadCandidates();

        showMessage("Results refreshed!", "success");

    } catch (error) {
        showMessage(getError(error));
    }
}

// Connect button
if (connectButton) {
    connectButton.addEventListener("click", connectWallet);
}

// Add candidate button
if (addCandidateButton) {
    addCandidateButton.addEventListener("click", addCandidate);
}

// Authorize voter button
if (authorizeVoterButton) {
    authorizeVoterButton.addEventListener("click", authorizeVoter);
}

// Start voting button
if (startVotingButton) {
    startVotingButton.addEventListener("click", startVoting);
}

// End voting button
if (endVotingButton) {
    endVotingButton.addEventListener("click", endVoting);
}

// Refresh button
if (refreshResultsButton) {
    refreshResultsButton.addEventListener("click", refreshResults);
}

// Detect MetaMask account changes
if (window.ethereum) {
    window.ethereum.on("accountsChanged", () => {
        window.location.reload();
    });

    window.ethereum.on("chainChanged", () => {
        window.location.reload();
    });
}
