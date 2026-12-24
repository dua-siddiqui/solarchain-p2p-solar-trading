# SolarChain – Blockchain Based Peer-to-Peer Solar Energy Trading

## About the Project

SolarChain is a blockchain-based project that allows people with solar panels to sell their extra electricity to other users directly. Instead of depending on a middleman, buyers and sellers can trade energy using an Ethereum smart contract.

The system allows users to register, create energy offers, buy available units, and view their transactions. All transactions are recorded on the blockchain.

## Project Details

- **Course:** Blockchain Technologies
- **Project Type:** Complex Computing Problem (CCP)
- **Area:** EnergyTech
- **Developed By:** Dua Siddiqui and Abdul Ahad
- **University:** Bahria University Karachi

## Main Features

- Users can register before trading.
- Sellers can list their extra solar energy for sale.
- Buyers can purchase full or partial energy offers.
- Payments are transferred directly to the seller.
- Extra payment is automatically refunded.
- Users can view available offers and trade history.
- Sellers can cancel their offers.
- All trades are recorded on the blockchain.

## Technologies Used

- Solidity 0.8.26
- Ethereum
- Ganache
- MetaMask
- HTML, CSS and JavaScript
- Ethers.js v6
- Node.js
- Remix IDE

## Project Structure

```text
solar-p2p/
│
├── contracts/
│   └── P2PSolarTrading.sol
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── contract-config.js
│
├── test/
│   └── flow-test.js
│
├── build/
├── compile.js
├── deploy.js
├── package.json
└── README.md
```

## How to Run the Project

### Requirements

Before starting, make sure you have:

- Node.js installed
- MetaMask extension installed
- VS Code

### Step 1: Install Dependencies

Open the project folder in VS Code and run:

```bash
npm install
```

### Step 2: Start Ganache

Open a terminal and run:

```bash
npm run chain
```

Ganache will start the local blockchain at:

`http://127.0.0.1:7545`

Keep this terminal running.

### Step 3: Compile and Deploy

Open another terminal and run:

```bash
npm run compile
npm run deploy
```

This will compile the smart contract and deploy it to Ganache.

### Step 4: Start the Website

Open a third terminal and run:

```bash
npm run serve
```

Now open your browser and visit:

`http://localhost:8000`

## MetaMask Setup

Add the Ganache network to MetaMask using the following details:

- **Network Name:** Ganache
- **RPC URL:** http://127.0.0.1:7545
- **Chain ID:** 1337
- **Currency Symbol:** ETH

Import two accounts using the private keys provided by Ganache. Use one account as the seller and the other as the buyer.

## Testing the Project

Run the following command to execute the automated tests:

```bash
npm test
```

The project includes 23 tests that check registration, offer creation, buying energy, partial purchases, payments, refunds, cancellation, and transaction history.

## Important Notes

- Energy is measured in kWh.
- Prices are set in wei per kWh.
- The project runs on test networks and does not require real ETH.
- A smart meter is not included, so the system cannot verify whether the electricity was physically delivered.
- This project is developed for university and learning purposes.

## Future Improvements

- Connect smart meters to verify energy delivery.
- Add automatic matching between buyers and sellers.
- Introduce an escrow payment system.
- Use Layer 2 networks to reduce transaction fees.
- Add a rating system for users.

## License

This project is available under the MIT License.
