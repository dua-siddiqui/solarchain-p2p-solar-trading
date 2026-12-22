/* ------------------------------------------------------------------
   SolarChain — frontend logic
   Needs: ethers.js v6 (loaded in index.html) and contract-config.js
------------------------------------------------------------------- */

const state = {
  provider: null,
  signer: null,
  contract: null,
  account: null,
  demo: false,
};

/* ---------------- small helpers ---------------- */

const $ = (id) => document.getElementById(id);

function toast(message, kind = "") {
  const box = $("toast");
  box.textContent = message;
  box.className = "toast " + kind;
  clearTimeout(box._timer);
  box._timer = setTimeout(() => box.classList.add("hidden"), 4000);
}

function shortAddr(addr) {
  if (!addr) return "—";
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

// wei -> ETH as a short string. Works even if the ethers library did not load,
// so Demo mode still shows numbers on a blocked network.
function eth(wei) {
  const value = typeof ethers !== "undefined"
    ? Number(ethers.formatEther(wei))
    : Number(BigInt(wei)) / 1e18;
  return value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

function looksLikeAddress(value) {
  if (typeof ethers !== "undefined") return ethers.isAddress(value);
  return /^0x[0-9a-fA-F]{40}$/.test(value);
}

function dateOf(timestamp) {
  return new Date(Number(timestamp) * 1000).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function savedAddress() {
  try {
    return localStorage.getItem("solarchain_address") || CONTRACT_ADDRESS || "";
  } catch (e) {
    return CONTRACT_ADDRESS || "";
  }
}

/* ---------------- wallet ---------------- */

async function connectWallet() {
  if (typeof ethers === "undefined") {
    toast("The ethers library did not load. Check your internet connection.", "bad");
    return;
  }
  if (!window.ethereum) {
    toast("MetaMask not found. Install it, or use Demo mode.", "bad");
    return;
  }

  const address = savedAddress();
  if (!address) {
    toast("Enter the deployed contract address first.", "bad");
    return;
  }

  try {
    state.demo = false;
    state.provider = new ethers.BrowserProvider(window.ethereum);
    await state.provider.send("eth_requestAccounts", []);
    state.signer = await state.provider.getSigner();
    state.account = await state.signer.getAddress();
    state.contract = new ethers.Contract(address, CONTRACT_ABI, state.signer);

    const net = await state.provider.getNetwork();
    $("netBadge").textContent = "Connected · chain " + net.chainId;
    $("netBadge").className = "badge badge-on";
    $("connectBtn").textContent = shortAddr(state.account);
    $("userCard").classList.remove("hidden");

    await refreshAll();
    toast("Wallet connected.", "ok");
  } catch (err) {
    toast(cleanError(err), "bad");
  }
}

function cleanError(err) {
  const raw = err?.reason || err?.shortMessage || err?.info?.error?.message || err?.message || "Something went wrong";
  return String(raw).replace("execution reverted: ", "");
}

/* ---------------- registration ---------------- */

async function loadUser() {
  if (state.demo) {
    $("userAddr").textContent = "0xDEMO...USER";
    $("userName").textContent = "Demo User";
    $("userSold").textContent = "40 kWh";
    $("userBought").textContent = "15 kWh";
    $("registerBox").classList.add("hidden");
    return;
  }

  const p = await state.contract.prosumers(state.account);
  $("userAddr").textContent = shortAddr(state.account);
  $("userName").textContent = p.registered ? p.name : "Not registered";
  $("userSold").textContent = p.unitsSold.toString() + " kWh";
  $("userBought").textContent = p.unitsBought.toString() + " kWh";
  $("registerBox").classList.toggle("hidden", p.registered);
}

async function register() {
  const name = $("regName").value.trim();
  const location = $("regLocation").value.trim();
  if (!name) return toast("Please type your name.", "bad");

  try {
    toast("Confirm the transaction in MetaMask...");
    const tx = await state.contract.registerProsumer(name, location);
    await tx.wait();
    toast("Registered successfully.", "ok");
    await refreshAll();
  } catch (err) {
    toast(cleanError(err), "bad");
  }
}

/* ---------------- stats ---------------- */

async function loadStats() {
  if (state.demo) {
    setStats(4, 3, 95, "0.095");
    return;
  }
  const [offers, trades, energy, value] = await state.contract.getStats();
  setStats(offers, trades, energy, eth(value));
}

function setStats(offers, trades, energy, value) {
  $("statOffers").textContent = offers.toString();
  $("statTrades").textContent = trades.toString();
  $("statEnergy").textContent = energy.toString();
  $("statValue").textContent = value;
}

/* ---------------- offers ---------------- */

const DEMO_OFFERS = [
  { id: 1, seller: "0xA1b2C3d4E5f60718293A4b5C6d7E8f9012345678", unitsAvailable: 30n, pricePerUnit: 1000000000000000n },
  { id: 2, seller: "0xB7c8D9e0F1a2b3C4d5E6f7081920A1b2C3d4E5f6", unitsAvailable: 12n, pricePerUnit: 850000000000000n },
  { id: 3, seller: "0xDEMOuser000000000000000000000000000000000", unitsAvailable: 20n, pricePerUnit: 1200000000000000n },
];

async function loadOffers() {
  const list = $("offerList");
  const offers = state.demo ? DEMO_OFFERS : await state.contract.getActiveOffers();

  if (!offers.length) {
    list.innerHTML = '<p class="empty">No energy on sale right now.</p>';
    return;
  }

  const me = state.demo ? DEMO_OFFERS[2].seller : state.account;
  list.innerHTML = offers
    .map((o) => {
      const mine = o.seller.toLowerCase() === String(me).toLowerCase();
      const price = eth(o.pricePerUnit);
      const total = eth(BigInt(o.unitsAvailable) * BigInt(o.pricePerUnit));

      return `
      <article class="offer ${mine ? "own" : ""}">
        <div class="offer-top">
          <p class="offer-units">${o.unitsAvailable.toString()} <span>kWh</span></p>
          <p class="offer-id">${mine ? '<span class="own-tag">Your offer</span>' : "Offer #" + o.id}</p>
        </div>
        <div class="offer-meta">
          <p>Price: <b>${price} ETH</b> / kWh</p>
          <p>Full lot: <b>${total} ETH</b></p>
          <p>Seller: <b>${shortAddr(o.seller)}</b></p>
        </div>
        ${
          mine
            ? `<button class="btn btn-ghost btn-wide" data-cancel="${o.id}">Cancel offer</button>`
            : `<div class="offer-buy">
                 <input type="number" min="1" max="${o.unitsAvailable}" value="1" id="buy-${o.id}" />
                 <button class="btn btn-primary" data-buy="${o.id}" data-price="${o.pricePerUnit}">Buy</button>
               </div>`
        }
      </article>`;
    })
    .join("");
}

async function buyEnergy(offerId, pricePerUnit) {
  if (state.demo) return toast("Demo mode only shows the interface. Connect a wallet to trade.", "bad");

  const units = parseInt($("buy-" + offerId).value, 10);
  if (!units || units < 1) return toast("Enter how many units you want.", "bad");

  try {
    const total = BigInt(units) * BigInt(pricePerUnit);
    toast("Confirm the payment in MetaMask...");
    const tx = await state.contract.buyEnergy(offerId, units, { value: total });
    await tx.wait();
    toast(`Bought ${units} kWh for ${eth(total)} ETH.`, "ok");
    await refreshAll();
  } catch (err) {
    toast(cleanError(err), "bad");
  }
}

async function cancelOffer(offerId) {
  if (state.demo) return toast("Demo mode only shows the interface.", "bad");
  try {
    const tx = await state.contract.cancelOffer(offerId);
    await tx.wait();
    toast("Offer cancelled.", "ok");
    await refreshAll();
  } catch (err) {
    toast(cleanError(err), "bad");
  }
}

async function createOffer() {
  if (state.demo) return toast("Demo mode only shows the interface.", "bad");

  const units = parseInt($("sellUnits").value, 10);
  const price = $("sellPrice").value;
  if (!units || units < 1) return toast("Enter the units you want to sell.", "bad");
  if (!price || Number(price) <= 0) return toast("Enter a price per kWh.", "bad");

  try {
    toast("Confirm the transaction in MetaMask...");
    const tx = await state.contract.createOffer(units, ethers.parseEther(price));
    await tx.wait();
    toast("Offer is live on the marketplace.", "ok");
    $("sellUnits").value = "";
    $("sellPrice").value = "";
    updateSellTotal();
    await refreshAll();
    switchTab("market");
  } catch (err) {
    toast(cleanError(err), "bad");
  }
}

/* ---------------- history ---------------- */

const DEMO_TRADES = [
  { id: 3, seller: "0xDEMOuser000000000000000000000000000000000", buyer: "0xB7c8D9e0F1a2b3C4d5E6f7081920A1b2C3d4E5f6", units: 10n, totalPrice: 12000000000000000n, timestamp: 1766000000n },
  { id: 2, seller: "0xA1b2C3d4E5f60718293A4b5C6d7E8f9012345678", buyer: "0xDEMOuser000000000000000000000000000000000", units: 15n, totalPrice: 15000000000000000n, timestamp: 1765800000n },
];

async function loadHistory() {
  const body = $("historyBody");
  const me = state.demo ? DEMO_TRADES[0].seller : state.account;
  const trades = state.demo ? DEMO_TRADES : await state.contract.getMyTrades(state.account);

  if (!trades.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty">No trades yet.</td></tr>';
    return;
  }

  body.innerHTML = [...trades]
    .reverse()
    .map((t) => {
      const sold = t.seller.toLowerCase() === String(me).toLowerCase();
      const other = sold ? t.buyer : t.seller;
      return `
      <tr>
        <td>${t.id.toString()}</td>
        <td class="${sold ? "role-sell" : "role-buy"}">${sold ? "Sold" : "Bought"}</td>
        <td class="mono">${shortAddr(other)}</td>
        <td>${t.units.toString()} kWh</td>
        <td>${eth(t.totalPrice)} ETH</td>
        <td>${dateOf(t.timestamp)}</td>
      </tr>`;
    })
    .join("");
}

/* ---------------- refresh + tabs ---------------- */

async function refreshAll() {
  try {
    await loadUser();
    await loadStats();
    await loadOffers();
    await loadHistory();
  } catch (err) {
    toast(cleanError(err), "bad");
  }
}

function switchTab(name) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("hidden", p.id !== name));
}

function updateSellTotal() {
  const units = parseFloat($("sellUnits").value) || 0;
  const price = parseFloat($("sellPrice").value) || 0;
  $("sellTotal").textContent = (units * price).toFixed(4).replace(/0+$/, "").replace(/\.$/, "") + " ETH";
}

/* ---------------- demo mode ---------------- */

function startDemo() {
  state.demo = true;
  state.account = DEMO_OFFERS[2].seller;
  $("netBadge").textContent = "Demo mode";
  $("netBadge").className = "badge badge-demo";
  $("userCard").classList.remove("hidden");
  refreshAll();
  toast("Demo mode: sample data only, no real transactions.");
}

/* ---------------- wiring ---------------- */

document.addEventListener("DOMContentLoaded", () => {
  $("addrInput").value = savedAddress();
  updateSellTotal();

  $("connectBtn").addEventListener("click", connectWallet);
  $("demoBtn").addEventListener("click", startDemo);
  $("registerBtn").addEventListener("click", register);
  $("createOfferBtn").addEventListener("click", createOffer);
  $("refreshBtn").addEventListener("click", refreshAll);

  $("saveAddrBtn").addEventListener("click", () => {
    const value = $("addrInput").value.trim();
    if (!looksLikeAddress(value)) return toast("That is not a valid contract address.", "bad");
    try {
      localStorage.setItem("solarchain_address", value);
    } catch (e) {
      /* some browsers block storage; the address still works for this visit */
    }
    toast("Address saved. Now connect your wallet.", "ok");
  });

  $("sellUnits").addEventListener("input", updateSellTotal);
  $("sellPrice").addEventListener("input", updateSellTotal);

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });

  // buy / cancel buttons are created later, so listen on the container
  $("offerList").addEventListener("click", (e) => {
    const buy = e.target.closest("[data-buy]");
    if (buy) return buyEnergy(buy.dataset.buy, buy.dataset.price);
    const cancel = e.target.closest("[data-cancel]");
    if (cancel) return cancelOffer(cancel.dataset.cancel);
  });

  if (window.ethereum) {
    window.ethereum.on("accountsChanged", () => location.reload());
    window.ethereum.on("chainChanged", () => location.reload());
  }
});
