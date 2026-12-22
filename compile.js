const fs = require('fs');
const path = require('path');
const solc = require('solc');

const file = 'P2PSolarTrading.sol';
const source = fs.readFileSync(path.join('contracts', file), 'utf8');

const input = {
  language: 'Solidity',
  sources: { [file]: { content: source } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: 'paris',
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } }
  }
};

const out = JSON.parse(solc.compile(JSON.stringify(input)));

if (out.errors) {
  let fatal = false;
  for (const e of out.errors) {
    console.log(`[${e.severity}] ${e.formattedMessage.trim()}`);
    if (e.severity === 'error') fatal = true;
  }
  if (fatal) process.exit(1);
}

const c = out.contracts[file]['P2PSolarTrading'];
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/P2PSolarTrading.abi.json', JSON.stringify(c.abi, null, 2));
fs.writeFileSync('build/P2PSolarTrading.bin', c.evm.bytecode.object);
console.log('COMPILED OK');
console.log('abi entries:', c.abi.length);
console.log('bytecode size (bytes):', c.evm.bytecode.object.length / 2);
