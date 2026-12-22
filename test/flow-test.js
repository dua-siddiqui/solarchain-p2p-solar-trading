const fs = require('fs');
const ganache = require('ganache');
const { ethers } = require('ethers');

const abi = JSON.parse(fs.readFileSync('build/P2PSolarTrading.abi.json', 'utf8'));
const bytecode = fs.readFileSync('build/P2PSolarTrading.bin', 'utf8');

function reason(e) {
  return [e?.reason, e?.shortMessage, e?.info?.error?.message, e?.message].filter(Boolean).join(' | ');
}

let pass = 0, fail = 0;
function check(label, cond, extra = '') {
  if (cond) { pass++; console.log('  PASS ', label, extra); }
  else { fail++; console.log('  FAIL ', label, extra); }
}

(async () => {
  const chain = ganache.provider({ logging: { quiet: true }, wallet: { totalAccounts: 4, defaultBalance: 100 } });
  const provider = new ethers.BrowserProvider(chain);
  const alice = await provider.getSigner(0); // seller
  const bob   = await provider.getSigner(1); // buyer
  const carol = await provider.getSigner(2); // unregistered

  // deploy
  const factory = new ethers.ContractFactory(abi, bytecode, alice);
  const c = await factory.deploy();
  await c.waitForDeployment();
  const addr = await c.getAddress();
  console.log('Deployed at', addr, '\n');

  const asAlice = c.connect(alice);
  const asBob   = c.connect(bob);
  const asCarol = c.connect(carol);

  // 1. registration
  console.log('1. Registration');
  await (await asAlice.registerProsumer('Alice', 'Sector F-8')).wait();
  await (await asBob.registerProsumer('Bob', 'Sector F-8')).wait();
  check('alice registered', await c.isRegistered(await alice.getAddress()));
  check('carol not registered', !(await c.isRegistered(await carol.getAddress())));
  try { await (await asAlice.registerProsumer('Alice again', 'X')).wait(); check('double register blocked', false); }
  catch (e) { check('double register blocked', /Already registered/.test(reason(e))); }

  // 2. unregistered cannot sell
  console.log('\n2. Access control');
  try { await (await asCarol.createOffer(10, ethers.parseEther('0.001'))).wait(); check('unregistered blocked', false); }
  catch (e) { check('unregistered blocked from selling', /Register first/.test(reason(e))); }

  // 3. create offer
  console.log('\n3. Create offer');
  const price = ethers.parseEther('0.001');
  await (await asAlice.createOffer(30, price)).wait();
  let offers = await c.getActiveOffers();
  check('one active offer', offers.length === 1, `(got ${offers.length})`);
  check('units = 30', offers[0].unitsAvailable === 30n);
  try { await (await asAlice.createOffer(0, price)).wait(); check('zero units blocked', false); }
  catch (e) { check('zero units blocked', /Units must be/.test(reason(e))); }

  // 4. cannot buy own energy
  console.log('\n4. Buying rules');
  try { await (await asAlice.buyEnergy(1, 5, { value: price * 5n })).wait(); check('self-buy blocked', false); }
  catch (e) { check('self-buy blocked', /Cannot buy your own energy/.test(reason(e))); }
  try { await (await asBob.buyEnergy(1, 5, { value: price * 2n })).wait(); check('underpay blocked', false); }
  catch (e) { check('underpay blocked', /Not enough ether sent/.test(reason(e))); }
  try { await (await asBob.buyEnergy(1, 999, { value: price * 999n })).wait(); check('overbuy blocked', false); }
  catch (e) { check('overbuy blocked', /Not enough units/.test(reason(e))); }

  // 5. partial buy + seller payment
  console.log('\n5. Partial purchase and payment');
  const aliceBefore = await provider.getBalance(await alice.getAddress());
  await (await asBob.buyEnergy(1, 10, { value: price * 10n })).wait();
  const aliceAfter = await provider.getBalance(await alice.getAddress());
  check('seller received exact amount', aliceAfter - aliceBefore === price * 10n,
        `(+${ethers.formatEther(aliceAfter - aliceBefore)} ETH)`);
  offers = await c.getActiveOffers();
  check('offer still active with 20 left', offers.length === 1 && offers[0].unitsAvailable === 20n);

  // 6. refund of extra ether
  console.log('\n6. Refund of overpayment');
  const bobAddr = await bob.getAddress();
  const bobBefore = await provider.getBalance(bobAddr);
  const rcpt = await (await asBob.buyEnergy(1, 5, { value: price * 20n })).wait();
  const gas = rcpt.gasUsed * rcpt.gasPrice;
  const bobAfter = await provider.getBalance(bobAddr);
  const spent = bobBefore - bobAfter - gas;
  check('buyer charged only for 5 units', spent === price * 5n, `(paid ${ethers.formatEther(spent)} ETH)`);

  // 7. auto close when sold out
  console.log('\n7. Sold out behaviour');
  await (await asBob.buyEnergy(1, 15, { value: price * 15n })).wait();
  offers = await c.getActiveOffers();
  check('offer closed after all units sold', offers.length === 0, `(active: ${offers.length})`);

  // 8. stats and history
  console.log('\n8. Stats and history');
  const [oCount, tCount, energy, value] = await c.getStats();
  check('3 trades recorded', tCount === 3n, `(got ${tCount})`);
  check('30 kWh traded', energy === 30n, `(got ${energy})`);
  check('value = 0.03 ETH', value === price * 30n, `(got ${ethers.formatEther(value)})`);
  const aliceTrades = await c.getMyTrades(await alice.getAddress());
  const bobTrades = await c.getMyTrades(bobAddr);
  check('seller sees 3 trades', aliceTrades.length === 3);
  check('buyer sees 3 trades', bobTrades.length === 3);
  const recent = await c.getRecentTrades(2);
  check('recent trades newest first', recent.length === 2 && recent[0].id === 3n);
  const p = await c.prosumers(await alice.getAddress());
  check('seller unitsSold = 30', p.unitsSold === 30n, `(got ${p.unitsSold})`);

  // 9. cancel
  console.log('\n9. Cancel offer');
  await (await asAlice.createOffer(8, price)).wait();
  try { await (await asBob.cancelOffer(2)).wait(); check('stranger cannot cancel', false); }
  catch (e) { check('stranger cannot cancel', /Not your offer/.test(reason(e))); }
  await (await asAlice.cancelOffer(2)).wait();
  offers = await c.getActiveOffers();
  check('cancelled offer removed from market', offers.length === 0);

  console.log(`\n==== ${pass} passed, ${fail} failed ====`);
  await chain.disconnect();
  process.exit(fail ? 1 : 0);
})();
