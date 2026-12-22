# SolarChain — Blockchain Based Peer-to-Peer Solar Energy Trading

A university semester project (Complex Computing Problem) that lets people with
solar panels sell their extra electricity units directly to their neighbours,
using an Ethereum smart contract instead of a middleman.

**Area:** EnergyTech · **Course:** Blockchain · **By:** Dua Siddiqui & Abdul Ahad

---

## What problem this solves

A house with solar panels often makes more electricity than it uses. Right now
that extra energy goes back to the utility company at a very low rate, and the
neighbour next door still buys electricity at the full rate. There is no easy
way for the two of them to deal directly, because neither one trusts the other
to pay or to deliver.

SolarChain puts that trust in a smart contract instead:

- a seller lists how many units (kWh) they have and the price per unit
- a buyer pays the contract, and the money goes straight to the seller
- every trade is written on the blockchain, so nobody can change the record later
- no company sits in the middle and takes a cut

---

## Project structure

```
solar-p2p/
├── contracts/
│   └── P2PSolarTrading.sol      # the smart contract (backend)
├── frontend/
│   ├── index.html               # the DApp page
│   ├── style.css                # styling
│   ├── app.js                   # wallet + contract logic
│   └── contract-config.js       # contract address + ABI
├── test/
│   └── flow-test.js             # 23 automated tests
├── deploy.js                    # deploys to the local chain
├── build/                       # compiled ABI and bytecode
├── compile.js                   # compiles the contract with solc
└── README.md
```

---

## How to run it

Everything can be run from VS Code. You only need Node.js installed.

### Setup (once)

```bash
npm install          # installs solc, ganache and ethers
```

Also install the MetaMask extension in your browser.

### Running it, step by step

Open three terminals in VS Code (the `+` button in the terminal panel).

**Terminal 1 — the local blockchain**

```bash
npm run chain
```

Ganache starts on `http://127.0.0.1:7545` and prints 10 accounts with their
private keys. Leave it running.

**Terminal 2 — compile and deploy**

```bash
npm run compile
npm run deploy
```

This prints the contract address and writes it into
`frontend/contract-config.js`, so the web page already knows where the
contract is.

**Terminal 3 — the web page**

```bash
npm run serve
```

Then open `http://localhost:8000`. Do not open `index.html` by double-clicking
it — MetaMask does not work on `file://` pages. The VS Code **Live Server**
extension works too.

### Connect MetaMask

1. MetaMask → Networks → Add network manually
   Name `Ganache`, RPC `http://127.0.0.1:7545`, Chain ID `1337`, Symbol `ETH`
2. Import two accounts using private keys printed by Ganache.
   Account 1 = seller, Account 2 = buyer. You need two, because the contract
   does not let anyone buy their own energy.

### The demo

1. Connect Wallet on Account 1, then Register
2. Sell energy → 30 units at 0.001 ETH → Create offer
3. Switch MetaMask to Account 2, the page reloads, Register again
4. Buy 10 units from the offer
5. The offer drops to 20 kWh, the stats go up, and My trades shows the record
6. Switch back to Account 1 and check the ETH balance in MetaMask — it went up

### Other ways to run it

- **Remix instead of the deploy script.** Paste `contracts/P2PSolarTrading.sol`
  into [remix.ethereum.org](https://remix.ethereum.org), compiler `0.8.26`,
  and under Advanced Configurations set **EVM version to `paris`**. Deploy with
  *Injected Provider – MetaMask*, then paste the address into the box on the page.
- **Sepolia test network.** Same as Remix above, but pick Sepolia in MetaMask and
  get free test ETH from a faucet. Slower, and you need two funded accounts.
- **Demo mode.** Open the page and press **Demo mode**. Sample offers and trades
  appear with no wallet at all. Useful if the network blocks something.

> Everything runs on test networks. Never use real ETH for this project.

## Running the tests (optional, nice for the report)

```bash
npm test
```

The tests check registration, access control, partial buying, exact payment to
the seller, refund of extra ether, auto-closing a sold-out offer, trade history
and cancelling.

---

## Smart contract functions

| Function | Who can call | What it does |
|---|---|---|
| `registerProsumer(name, location)` | anyone, once | Registers a user so they can trade |
| `createOffer(units, pricePerUnit)` | registered user | Lists kWh for sale (price in wei per kWh) |
| `buyEnergy(offerId, units)` | registered user, payable | Buys some or all units, pays the seller, refunds extra |
| `cancelOffer(offerId)` | the seller of that offer | Removes the offer from the market |
| `getActiveOffers()` | anyone | All offers still open |
| `getMyTrades(user)` | anyone | Trade history of one user |
| `getRecentTrades(count)` | anyone | Latest trades, newest first |
| `getStats()` | anyone | Offer count, trade count, kWh traded, value traded |

### Events

`ProsumerRegistered`, `OfferCreated`, `OfferCancelled`, `EnergyPurchased`

---

## Notes

- Energy is counted in **whole kWh**. Price is in **wei per kWh**
  (`1 ETH = 10^18 wei`), so small prices like `0.001 ETH` work fine.
- The contract never holds money. Payment moves to the seller in the same
  transaction, and any extra ether is sent back to the buyer.
- State is updated before any transfer, which protects against reentrancy.
- The contract is compiled with `evmVersion: paris` so it also runs on older
  local chains like Ganache.
- A real system would also need a smart meter to confirm the energy was actually
  delivered. That part is out of scope for this project and is written in the
  report under *Limitations and future work*.

---

## Licence

MIT — free to use for study.
