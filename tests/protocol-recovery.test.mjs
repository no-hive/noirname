import '../scripts/host.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {encodeAbiParameters,encodeEventTopics,encodeFunctionData} from 'viem';
import {findBridgeRecord} from '../src/protocol.mjs';
const abi=JSON.parse(fs.readFileSync(new URL('../artifacts/l1/NamePortal.json',import.meta.url))).abi;
const hex=n=>'0x'+n.repeat(64),config={portal:'0x'+'a'.repeat(40),portalDeploymentBlock:'50'},record={namehash:hex('1'),secretHash:hex('2'),state:'prepared'},hash=hex('3');
const log={address:config.portal,topics:encodeEventTopics({abi,eventName:'NameBridged',args:{owner:'0x'+'b'.repeat(40),nameHash:record.namehash,messageHash:hex('4')}}),data:encodeAbiParameters([{type:'uint256'},{type:'bytes32'}],[8n,record.secretHash])};
const receipt={status:'success',transactionHash:hash,logs:[log]};
test('Pre-send recovery scans through an uncached tip, including a transaction mined just now',async()=>{
 const ranges=[],client={getBlockNumber:async options=>{assert.equal(options.cacheTime,0);return 4050n},getLogs:async options=>{ranges.push([options.fromBlock,options.toBlock]);return options.toBlock===4050n?[{args:{secretHash:record.secretHash},transactionHash:hash}]:[]},getTransactionReceipt:async()=>receipt};
 const found=await findBridgeRecord(client,config,abi,record);assert.equal(found.l1Tx,hash);assert.equal(found.messageIndex,'8');assert.deepEqual(ranges,[[50n,2049n],[2050n,4049n],[4050n,4050n]]);
});
test('Known transaction hash waits for that receipt and never attempts a fresh event scan',async()=>{
 const client={waitForTransactionReceipt:async({hash:tx})=>{assert.equal(tx,hash);return receipt},getBlockNumber:async()=>{throw new Error('Unexpected scan')}};
 assert.equal((await findBridgeRecord(client,config,abi,{...record,l1Tx:hash})).state,'sent');
});
test('Pending recovery skips unrelated portal calldata and retains a matching unmined hash',async()=>{
 const client={getBlockNumber:async()=>50n,getLogs:async()=>[],getBlock:async()=>({transactions:[{to:config.portal,input:'0xdeadbeef'},{to:config.portal,input:encodeFunctionData({abi,functionName:'bridge',args:[record.namehash,record.secretHash]}),hash}]})};
 const pending=await findBridgeRecord(client,config,abi,record);assert.equal(pending.l1Tx,hash);assert.equal(pending.messageHash,undefined);
});
