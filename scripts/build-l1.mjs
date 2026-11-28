import fs from 'node:fs';
import path from 'node:path';
import solc from 'solc';
const base = path.resolve(import.meta.dirname, '..');
const l1 = path.join(base, 'node_modules/@aztec/l1-artifacts/l1-contracts');
const sources = Object.fromEntries(['NamePortal.sol', 'LocalENS.sol', 'TestBridge.sol'].map(name =>
  [name, { content: fs.readFileSync(path.join(base, '1-ethereum-contracts/src', name), 'utf8') }]));
const output = JSON.parse(solc.compile(JSON.stringify({language:'Solidity', sources, settings:{
  optimizer:{enabled:true,runs:200}, evmVersion:'cancun',
  outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}
}}), {import: name => {
  const resolved = name.startsWith('@aztec/') ? path.join(l1, 'src', name.slice(7))
    : name.startsWith('@oz/') ? path.join(l1, 'lib/openzeppelin-contracts/contracts', name.slice(4))
    : path.join(l1, name);
  try {return {contents:fs.readFileSync(resolved, 'utf8')}} catch {return {error:`Missing import ${name}`}}
}}));
for (const error of output.errors ?? []) {
  if (error.severity === 'error') throw new Error(error.formattedMessage);
}
fs.mkdirSync(path.join(base,'artifacts/l1'), {recursive:true});
for (const file of Object.values(output.contracts)) for (const [name, data] of Object.entries(file)) {
  if (data.evm.bytecode.object) fs.writeFileSync(path.join(base,'artifacts/l1',`${name}.json`),
    JSON.stringify({contractName:name,compiler:solc.version(),abi:data.abi,bytecode:`0x${data.evm.bytecode.object}`},null,2));
}
console.log('L1 contracts compiled with', solc.version());
