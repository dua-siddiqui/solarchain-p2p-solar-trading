/**
 * Deploys P2PSolarTrading to a local chain (Ganache) straight from the terminal.
 *
 *   node compile.js      # first, to build the ABI and bytecode
 *   node deploy.js       # then this
 *
 * By default it talks to http://127.0.0.1:7545 (the Ganache app).
 * If your Ganache runs on another port:
 *
 *   node deploy.js http://127.0.0.1:8545
 *
 * After deploying it writes the new address into frontend/contract-config.js,
 * so the web page already knows where the contract lives.
 */

const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const RPC_URL = process.argv[2] || process.env.RPC_URL || "http://127.0.0.1:7545";

async function main() {
  const abiPath = path.join("build", "P2PSolarTrading.abi.json");
  const binPath = path.join("build", "P2PSolarTrading.bin");

  if (!fs.existsSync(abiPath) || !fs.existsSync(binPath)) {
    console.error("Build files are missing. Run `node compile.js` first.");
    process.exit(1);
  }

  const abi = JSON.parse(fs.readFileSync(abiPath, "utf8"));
  const bytecode = fs.readFileSync(binPath, "utf8");

  console.log("Connecting to", RPC_URL);
  const provider = new ethers.JsonRpcProvider(RPC_URL);

  let signer;
  try {
    signer = await provider.getSigner(0);
  } catch (err) {
    console.error("Could not reach the chain. Is Ganache running on " + RPC_URL + " ?");
    process.exit(1);
  }

  const deployer = await signer.getAddress();
  const balance = await provider.getBalance(deployer);
  console.log("Deploying from", deployer, "-", ethers.formatEther(balance), "ETH");

  const factory = new ethers.ContractFactory(abi, bytecode, signer);
  const contract = await factory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("\n  P2PSolarTrading deployed at:", address, "\n");

  // put the address into the frontend config so the page finds it by itself
  const configPath = path.join("frontend", "contract-config.js");
  const config = fs.readFileSync(configPath, "utf8");
  const updated = config.replace(
    /const CONTRACT_ADDRESS = "[^"]*";/,
    `const CONTRACT_ADDRESS = "${address}";`
  );
  fs.writeFileSync(configPath, updated);
  console.log("Address saved into frontend/contract-config.js");
  console.log("Now serve the frontend folder and open it in the browser.");
}

main().catch((err) => {
  console.error("\nDeploy failed:", err.shortMessage || err.message);
  process.exit(1);
});
