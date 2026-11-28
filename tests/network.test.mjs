import '../scripts/host.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {ALPHA,assertAlphaInfo,checkAlphaClients} from '../scripts/alpha-network.mjs';
const info=()=>({nodeVersion:ALPHA.sdkVersion,l1ChainId:1,rollupVersion:ALPHA.rollupVersion,realProofs:true,
  l1ContractAddresses:{registryAddress:ALPHA.registry,rollupAddress:ALPHA.rollup,inboxAddress:ALPHA.inbox}});
const client=()=>({getChainId:async()=>1,getCode:async()=>'0x6000',
  readContract:async({functionName})=>({getCanonicalRollup:ALPHA.rollup,getInbox:ALPHA.inbox,getVersion:BigInt(ALPHA.rollupVersion)})[functionName]});
test('Alpha preflight rejects wrong protocol, chain, simulated proofs and replaced node addresses',()=>{
  for(const patch of [{nodeVersion:'5.2.1'},{l1ChainId:11155111},{rollupVersion:1},{realProofs:false}])
    assert.throws(()=>assertAlphaInfo({...info(),...patch}));
  for(const field of ['registryAddress','rollupAddress','inboxAddress']) {
    const altered=info();altered.l1ContractAddresses[field]='0x0000000000000000000000000000000000000000';
    assert.throws(()=>assertAlphaInfo(altered),/address mismatch/);
  }
});
test('Alpha preflight accepts matching Ethereum and Aztec state without a signer',async()=>{
  assert.equal((await checkAlphaClients({getNodeInfo:async()=>info()},client())).nodeVersion,'5.2.0');
});
test('Alpha preflight rejects wrong Ethereum chain and empty dependencies',async()=>{
  const node={getNodeInfo:async()=>info()};
  await assert.rejects(checkAlphaClients(node,{...client(),getChainId:async()=>31337}),/mainnet/);
  for(const code of [undefined,'0x'])
    await assert.rejects(checkAlphaClients(node,{...client(),getCode:async()=>code}),/No contract code/);
});
test('Alpha preflight detects canonical rollup, Inbox and version upgrades before deployment',async()=>{
  for(const field of ['getCanonicalRollup','getInbox','getVersion']) {
    const c=client(),read=c.readContract;
    c.readContract=async(args)=>args.functionName===field?(field==='getVersion'?1n:ALPHA.ensRegistry):read(args);
    await assert.rejects(checkAlphaClients({getNodeInfo:async()=>info()},c),/differs from the pinned/);
  }
});
