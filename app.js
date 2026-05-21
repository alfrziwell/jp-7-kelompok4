// ============ CONFIGURATION ============
// PASTIKAN UNTUK UPDATE NILAI-NILAI INI SETELAH DEPLOY CONTRACT DI REMIX

const CONTRACT_ADDRESS = "0x56A030bf97c09594e7C7B49F4e362B8751a571B8"; // TODO: Ganti dengan address contract setelah deploy
const CONTRACT_ABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [],
    "name": "InsufficientBalance",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidAmount",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "OnlyOwner",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "TransferFailed",
    "type": "error"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "user",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "DepositReceived",
    "type": "event"
  },
  {
    "inputs": [
      {
        "internalType": "uint64",
        "name": "_destinationChainSelector",
        "type": "uint64"
      },
      {
        "internalType": "address",
        "name": "_receiver",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "_amount",
        "type": "uint256"
      }
    ],
    "name": "transferToL2",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_amount",
        "type": "uint256"
      }
    ],
    "name": "withdraw",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "user",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint64",
        "name": "destinationChainSelector",
        "type": "uint64"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "receiver",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "WithdrawalInitiated",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "withdrawAll",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "stateMutability": "payable",
    "type": "receive"
  },
  {
    "inputs": [],
    "name": "getBalance",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "_user",
        "type": "address"
      }
    ],
    "name": "getUserDeposit",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "owner",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "totalBalance",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "userDeposits",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] // TODO: Ganti dengan ABI dari contract (copy dari Remix)

// CCIP Router Address untuk Sepolia
const ROUTER_ADDRESS = "0xD0daae2231E9CB0Ff1859a7bF06051229dcc6E34";

// Chain Selector IDs
const CHAIN_SELECTORS = {
    "16015286601757825753": "Ethereum Sepolia",
    "3478487238524512106": "Arbitrum Sepolia",
    "10344971235874465080": "Base Sepolia"
};

// ============ STATE VARIABLES ============
let provider = null;
let signer = null;
let contract = null;
let userAddress = null;
let isConnected = false;

// ============ HISTORY MANAGEMENT ============
/**
 * Save transaction to history
 */
function saveToHistory(type, amount, details) {
    try {
        const key = `history_${userAddress || 'temp'}`;
        let history = JSON.parse(localStorage.getItem(key)) || [];
        
        const transaction = {
            id: Date.now(),
            type: type, // 'deposit' or 'transfer'
            amount: amount,
            details: details, // e.g., recipient address, destination chain
            timestamp: new Date().toLocaleString(),
            hash: details.hash || ''
        };
        
        history.unshift(transaction); // Add to beginning
        
        // Keep only last 50 transactions
        if (history.length > 50) {
            history = history.slice(0, 50);
        }
        
        localStorage.setItem(key, JSON.stringify(history));
        displayHistory();
    } catch (error) {
        console.error('Error saving history:', error);
    }
}

/**
 * Display transaction history
 */
function displayHistory() {
    try {
        const key = `history_${userAddress || 'temp'}`;
        const history = JSON.parse(localStorage.getItem(key)) || [];
        const historyList = document.getElementById('historyList');
        
        if (history.length === 0) {
            historyList.innerHTML = '<div class="history-empty">No transactions yet</div>';
            return;
        }
        
        let html = '';
        history.forEach(tx => {
            const icon = tx.type === 'deposit' ? '💰' : '🌉';
            const action = tx.type === 'deposit' ? 'Deposit' : 'Transfer';
            
            let detail = '';
            if (tx.type === 'deposit') {
                detail = 'To Vault';
            } else if (tx.details && tx.details.recipient) {
                detail = `To ${tx.details.recipient.substring(0, 10)}...`;
            }
            
            html += `
                <div class="history-item">
                    <div class="history-type">
                        <span class="history-icon">${icon}</span>
                        <div class="history-info">
                            <div class="history-action">${action}</div>
                            <div class="history-detail">${detail}</div>
                        </div>
                    </div>
                    <div>
                        <div class="history-amount">+${tx.amount} ETH</div>
                        <div class="history-time">${new Date(tx.timestamp).toLocaleTimeString()}</div>
                    </div>
                </div>
            `;
        });
        
        historyList.innerHTML = html;
    } catch (error) {
        console.error('Error displaying history:', error);
    }
}

/**
 * Clear transaction history
 */
function clearHistory() {
    if (confirm('Are you sure? This cannot be undone.')) {
        try {
            const key = `history_${userAddress || 'temp'}`;
            localStorage.removeItem(key);
            displayHistory();
            showStatus('History cleared', 'info');
        } catch (error) {
            console.error('Error clearing history:', error);
        }
    }
}

// ============ INITIALIZATION ============
document.addEventListener('DOMContentLoaded', async () => {
    // Check if Metamask is installed
    if (typeof window.ethereum === 'undefined') {
        showStatus('Please install MetaMask to use this dApp', 'error');
        disableAllButtons();
        return;
    }

    // Check if already connected
    const accounts = await window.ethereum.request({ method: 'eth_accounts' });
    if (accounts.length > 0) {
        await initializeProvider(accounts[0]);
    }

    // Listen for chain changes
    window.ethereum.on('chainChanged', () => {
        window.location.reload();
    });

    // Listen for account changes
    window.ethereum.on('accountsChanged', (accounts) => {
        if (accounts.length === 0) {
            disconnectWallet();
        } else {
            initializeProvider(accounts[0]);
        }
    });

    // Form validation and event listeners
    document.getElementById('depositAmount').addEventListener('input', validateDepositForm);
    document.getElementById('destinationChain').addEventListener('change', validateTransferForm);
    document.getElementById('recipientAddress').addEventListener('input', validateTransferForm);
    document.getElementById('transferAmount').addEventListener('input', validateTransferForm);

    // Auto-refresh vault balance every 5 seconds when connected
    setInterval(() => {
        if (isConnected && contract) {
            updateVaultBalance();
        }
    }, 5000);
});

// ============ FORM VALIDATION ============

/**
 * Validate deposit form and enable/disable button
 */
function validateDepositForm() {
    const amount = document.getElementById('depositAmount').value;
    const btn = document.getElementById('depositBtn');
    
    if (amount && parseFloat(amount) > 0 && isConnected) {
        btn.disabled = false;
    } else {
        btn.disabled = true;
    }
}

/**
 * Validate transfer form, calculate fees, and enable/disable button
 */
async function validateTransferForm() {
    try {
        const destinationChain = document.getElementById('destinationChain').value;
        const recipientAddress = document.getElementById('recipientAddress').value;
        const transferAmount = document.getElementById('transferAmount').value;
        const btn = document.getElementById('transferBtn');
        const feeEstimate = document.getElementById('feeEstimate');
        const totalCost = document.getElementById('totalCost');
        
        // Reset if any field is empty
        if (!destinationChain || !recipientAddress || !transferAmount) {
            btn.disabled = true;
            feeEstimate.textContent = '-- ETH';
            totalCost.textContent = '-- ETH';
            return;
        }
        
        // Validate recipient address format
        if (!ethers.isAddress(recipientAddress)) {
            btn.disabled = true;
            feeEstimate.textContent = '-- ETH';
            totalCost.textContent = '-- ETH';
            return;
        }
        
        // Validate amount
        const amount = parseFloat(transferAmount);
        if (!amount || amount <= 0) {
            btn.disabled = true;
            feeEstimate.textContent = '-- ETH';
            totalCost.textContent = '-- ETH';
            return;
        }
        
        // Calculate fee (0.1% of transfer amount)
        const estimatedFee = amount * 0.001;
        const totalAmount = amount + estimatedFee;
        
        feeEstimate.textContent = estimatedFee.toFixed(6);
        totalCost.textContent = totalAmount.toFixed(6);
        
        // Check if user is connected and all fields are valid
        if (isConnected) {
            btn.disabled = false;
        } else {
            btn.disabled = true;
        }
    } catch (error) {
        console.error('Validation error:', error);
        document.getElementById('transferBtn').disabled = true;
    }
}

// ============ UTILITY FUNCTIONS ============

/**
 * Initialize ethers.js provider and contract
 */
async function initializeProvider(account) {
    try {
        // Validate contract configuration
        if (CONTRACT_ADDRESS === "0x" || CONTRACT_ABI.length === 0) {
            showStatus('Contract address or ABI not configured. Please update app.js', 'warning');
            return;
        }

        // Create ethers provider and signer
        provider = new ethers.BrowserProvider(window.ethereum);
        signer = await provider.getSigner();
        userAddress = account;

        // Create contract instance
        contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

        // Update UI
        updateWalletDisplay();
        enableButtons();
        await updateVaultBalance();

        // Verify we're on Sepolia
        const network = await provider.getNetwork();
        if (network.chainId !== 11155111n) {
            showStatus('Wrong network! Please switch to Sepolia testnet', 'error');
            disableAllButtons();
            return;
        }

        isConnected = true;
        showStatus('Successfully connected to Sepolia!', 'success');
        displayHistory();
    } catch (error) {
        console.error('Error initializing provider:', error);
        showStatus(`Initialization error: ${error.message}`, 'error');
    }
}

/**
 * Update wallet display
 */
function updateWalletDisplay() {
    const addressDisplay = document.getElementById('walletAddress');
    const connectBtn = document.getElementById('connectBtn');
    
    if (userAddress) {
        addressDisplay.textContent = `${userAddress.slice(0, 6)}...${userAddress.slice(-4)}`;
        connectBtn.textContent = '✓ Connected';
        connectBtn.disabled = true;
    } else {
        addressDisplay.textContent = 'Not connected';
        connectBtn.textContent = 'Connect Wallet';
        connectBtn.disabled = false;
    }
}

/**
 * Update vault balance display
 */
async function updateVaultBalance() {
    try {
        if (!contract || !userAddress) return;

        // Get user's personal deposit instead of total contract balance
        const balance = await contract.getUserDeposit(userAddress);
        const balanceEth = ethers.formatEther(balance);
        const balanceNum = parseFloat(balanceEth);
        
        document.getElementById('vaultBalance').textContent = `${balanceNum.toFixed(4)} ETH`;
        
        // Estimate USD value (assuming $2000 per ETH for demo)
        const usdValue = (balanceNum * 2000).toFixed(2);
        document.getElementById('balanceUSD').textContent = `≈ $${usdValue} USD`;
        
        // Update contract address display
        const contractAddrEl = document.getElementById('contractAddr');
        if (contractAddrEl.textContent === 'Not set') {
            contractAddrEl.textContent = `${CONTRACT_ADDRESS.slice(0, 8)}...${CONTRACT_ADDRESS.slice(-6)}`;
        }
    } catch (error) {
        console.error('Error fetching balance:', error);
        document.getElementById('vaultBalance').textContent = '-- ETH';
    }
}

/**
 * Show status message
 */
function showStatus(message, type = 'info') {
    const statusDiv = document.getElementById('statusMessage');
    statusDiv.textContent = message;
    statusDiv.style.display = 'block';
    
    if (type === 'success') {
        statusDiv.className = 'status-success';
    } else if (type === 'error') {
        statusDiv.className = 'status-error';
    } else if (type === 'warning') {
        statusDiv.className = 'status-warning';
    } else {
        statusDiv.className = 'status-info';
    }
    
    setTimeout(() => statusDiv.style.display = 'none', 6000);
}

/**
 * Enable all buttons
 */
function enableButtons() {
    validateDepositForm();
    validateTransferForm();
}

/**
 * Disable all buttons
 */
function disableAllButtons() {
    document.getElementById('depositBtn').disabled = true;
    document.getElementById('transferBtn').disabled = true;
}

/**
 * Format address
 */
function formatAddress(address) {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// ============ USER ACTIONS ============

/**
 * Connect to Metamask wallet
 */
async function connectWallet() {
    try {
        if (typeof window.ethereum === 'undefined') {
            showStatus('Please install MetaMask', 'error');
            return;
        }

        // Request account access
        const accounts = await window.ethereum.request({ 
            method: 'eth_requestAccounts' 
        });

        // Check if on Sepolia
        const chainId = await window.ethereum.request({ method: 'eth_chainId' });
        if (chainId !== '0xaa36a7') { // Sepolia chain ID
            showStatus('Wrong network detected. Switching to Sepolia...', 'warning');
            // Attempt to switch chain
            try {
                await window.ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: '0xaa36a7' }],
                });
            } catch (switchError) {
                showStatus('Please manually switch to Sepolia testnet in MetaMask', 'error');
                return;
            }
        }

        await initializeProvider(accounts[0]);
    } catch (error) {
        console.error('Connection error:', error);
        if (error.code === 4001) {
            showStatus('Connection rejected by user', 'warning');
        } else {
            showStatus(`Connection error: ${error.message}`, 'error');
        }
    }
}

/**
 * Disconnect wallet
 */
function disconnectWallet() {
    userAddress = null;
    signer = null;
    contract = null;
    isConnected = false;
    updateWalletDisplay();
    disableAllButtons();
    document.getElementById('vaultBalance').textContent = '-- ETH';
}

/**
 * Deposit ETH to vault
 */
async function depositETH() {
    try {
        if (!isConnected) {
            showStatus('Please connect wallet first', 'error');
            return;
        }

        const depositBtn = document.getElementById('depositBtn');
        const amount = document.getElementById('depositAmount').value;

        if (!amount || parseFloat(amount) <= 0) {
            showStatus('Please enter a valid amount', 'error');
            return;
        }

        // Convert to wei
        const amountWei = ethers.parseEther(amount);

        // Get current balance
        const userBalance = await provider.getBalance(userAddress);
        if (userBalance < amountWei) {
            showStatus('Insufficient balance in your wallet', 'error');
            return;
        }

        // Show loading state
        depositBtn.disabled = true;
        depositBtn.innerHTML = '<span class="spinner"></span> Processing...';
        showStatus('Processing deposit... Please confirm in MetaMask', 'info');

        // Send transaction to receive() function
        const tx = await signer.sendTransaction({
            to: CONTRACT_ADDRESS,
            value: amountWei
        });

        showStatus(`Deposit submitted! TX: ${formatAddress(tx.hash)}`, 'info');

        // Wait for confirmation
        const receipt = await tx.wait();
        
        if (receipt.status === 1) {
            showStatus(`✓ Deposit successful! Added ${amount} ETH to vault.`, 'success');
            saveToHistory('deposit', amount, { hash: tx.hash });
            document.getElementById('depositAmount').value = '';
            await updateVaultBalance();
        } else {
            showStatus('Deposit failed', 'error');
        }
    } catch (error) {
        console.error('Deposit error:', error);
        if (error.code === 'ACTION_REJECTED') {
            showStatus('Transaction rejected by user', 'warning');
        } else {
            showStatus(`Error: ${error.message}`, 'error');
        }
    } finally {
        // Reset button state
        const depositBtn = document.getElementById('depositBtn');
        depositBtn.disabled = false;
        depositBtn.textContent = 'Deposit ETH';
    }
}

/**
 * Transfer ETH to L2 via CCIP
 */
async function transferToL2() {
    try {
        if (!isConnected) {
            showStatus('Please connect wallet first', 'error');
            return;
        }

        const destinationChain = document.getElementById('destinationChain').value;
        const recipientAddress = document.getElementById('recipientAddress').value;
        const transferAmount = document.getElementById('transferAmount').value;

        // Validation
        if (!destinationChain) {
            showStatus('Please select destination chain', 'error');
            return;
        }

        if (!ethers.isAddress(recipientAddress)) {
            showStatus('Invalid recipient address', 'error');
            return;
        }

        if (!transferAmount || parseFloat(transferAmount) <= 0) {
            showStatus('Please enter a valid amount', 'error');
            return;
        }

        // Convert to wei
        const amountWei = ethers.parseEther(transferAmount);

        // Check vault balance
        const vaultBalance = await contract.getBalance();
        if (vaultBalance < amountWei) {
            showStatus(`❌ Insufficient balance in vault. Your vault has ${ethers.formatEther(vaultBalance)} ETH but need ${transferAmount} ETH. Please deposit first!`, 'error');
            return;
        }

        // Estimate fee (simulated as 0.1% of transfer amount)
        const estimatedFee = ethers.parseEther((parseFloat(transferAmount) * 0.001).toFixed(6));
        const totalCost = amountWei + estimatedFee;

        document.getElementById('feeEstimate').textContent = `${ethers.formatEther(estimatedFee).slice(0, 8)} ETH`;
        document.getElementById('totalCost').textContent = `${ethers.formatEther(totalCost).slice(0, 8)} ETH`;

        if (vaultBalance < totalCost) {
            const shortBy = ethers.formatEther(totalCost - vaultBalance);
            showStatus(`❌ Insufficient balance for transfer + fees. Vault needs ${ethers.formatEther(totalCost)} ETH but only has ${ethers.formatEther(vaultBalance)} ETH (short by ${shortBy} ETH). Deposit more!`, 'error');
            return;
        }

        // Show loading state
        const transferBtn = document.querySelector('button[onclick="transferToL2()"]');
        if (transferBtn) {
            transferBtn.disabled = true;
            transferBtn.innerHTML = '<span class="spinner"></span> Processing...';
        }
        showStatus('Submitting cross-chain transfer... Confirm in MetaMask', 'info');

        // Convert destination chain to BigInt (uint64)
        const chainSelectorBigInt = BigInt(destinationChain);

        // Call transferToL2
        const tx = await contract.transferToL2(
            chainSelectorBigInt,
            recipientAddress,
            amountWei,
            {
                gasLimit: 500000
            }
        );

        const chainName = CHAIN_SELECTORS[destinationChain] || 'L2';
        showStatus(`Transfer submitted to ${chainName}! TX: ${formatAddress(tx.hash)}`, 'info');

        // Wait for confirmation
        const receipt = await tx.wait();

        if (receipt.status === 1) {
            showStatus(`✓ Transfer successful! Sending ${transferAmount} ETH to ${chainName}. Bridge time: 5-15 minutes.`, 'success');
            saveToHistory('transfer', transferAmount, { chain: chainName, recipient: recipientAddress, hash: tx.hash });
            document.getElementById('transferAmount').value = '';
            document.getElementById('recipientAddress').value = '';
            document.getElementById('destinationChain').value = '';
            document.getElementById('recipientAddress').value = '';
            document.getElementById('transferAmount').value = '';
            document.getElementById('feeEstimate').textContent = '-- ETH';
            document.getElementById('totalCost').textContent = '-- ETH';
            await updateVaultBalance();
        } else {
            showStatus('Transfer failed', 'error');
        }
    } catch (error) {
        console.error('Transfer error:', error);
        if (error.code === 'ACTION_REJECTED') {
            showStatus('Transaction rejected by user', 'warning');
        } else {
            showStatus(`Error: ${error.message}`, 'error');
        }    } finally {
        // Reset button state
        const transferBtn = document.querySelector('button[onclick="transferToL2()"]');
        if (transferBtn) {
            transferBtn.disabled = false;
            transferBtn.textContent = 'Transfer to L2';
        }    }
}

// ============ AUTO-UPDATE ============

// Update balance every 10 seconds
setInterval(async () => {
    if (isConnected) {
        await updateVaultBalance();
    }
}, 10000);
