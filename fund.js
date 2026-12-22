const { ethers } = require("ethers");

const provider = new ethers.JsonRpcProvider("http://127.0.0.1:7545");

(async () => {
  const bank = await provider.getSigner(0);
  for (const to of process.argv.slice(2)) {
    const tx = await bank.sendTransaction({ to, value: ethers.parseEther("100") });
    await tx.wait();
    const balance = await provider.getBalance(to);
    console.log(to, "->", ethers.formatEther(balance), "ETH");
  }
})();