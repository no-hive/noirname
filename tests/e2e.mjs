import assert from 'node:assert/strict';
import {createWalletClient,http} from 'viem';
import {mnemonicToAccount} from 'viem/accounts';
import {namehash} from 'viem/ens';
import {readArtifact,localWallet} from '../scripts/deploy.mjs';
import {newRecovery,readBridgeReceipt,waitForMessage,claimName,listClaimKeys,listVerifiedNames,findBridgeRecord,attachContracts,appTransaction,Fr,checkNetwork,deploymentId,validateRecovery} from '../src/protocol.mjs';
import {buildAllowlist,portalContent} from '../src/claims.mjs';
import {RecoveryStore} from '../src/recovery-store.mjs';

export async function runE2E(ctx) {
  const {config,node,wallet,owner,registry,app,evm,publicClient,l1RpcUrl}=ctx;
  const abi=readArtifact('l1','NamePortal').abi;
  const read=(functionName,args=[])=>publicClient.readContract({address:config.portal,abi,functionName,args});
  let passed=0;
  const ok=message=>console.log(`PASS ${++passed}: ${message}`);
  await checkNetwork(node,publicClient,config);ok('L1/L2 chain, version and registry agree');
  assert.equal(await read('ownerOf',[namehash('alice.eth')]),evm.account.address);
  assert.equal(await read('ownerOf',[namehash('wrapped.eth')]),evm.account.address);ok('Unwrapped and wrapped ENS owners');
  assert.equal(await read('contentHash',[namehash('alice.eth')]),portalContent(namehash('alice.eth')));ok('Solidity / SDK content hash equality');
  await assert.rejects(publicClient.simulateContract({address:config.portal,abi,functionName:'initialize',args:[config.aztecGovernance,config.registry],account:evm.account}));ok('Initialization cannot be repeated');
  const other=mnemonicToAccount('test test test test test test test test test test test junk',{addressIndex:2});
  const record={...await newRecovery(config,'Alice.ETH'),searchFromBlock:(await publicClient.getBlockNumber()).toString()};
  const data=new Map(),disk={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  const recovery=()=>new RecoveryStore({getWallet:async()=>evm,context:{origin:'http://localhost:5173',chainId:config.chainId,deployment:deploymentId(config)},validate:r=>validateRecovery(config,r),storage:disk});
  const vault=recovery();vault.upsert(record);const backup=await vault.backup();
  const imported=recovery();assert.deepEqual(await imported.restore(JSON.parse(JSON.stringify(backup))),[record]);ok('Wallet-signed file restores a real prepared claim');
  await assert.rejects(publicClient.simulateContract({address:config.portal,abi,functionName:'bridge',args:[record.namehash,record.secretHash],account:other}));ok('Non-owner cannot bridge');
  await assert.rejects(publicClient.simulateContract({address:config.portal,abi,functionName:'bridge',args:[namehash('unregistered.eth'),record.secretHash],account:evm.account}));ok('Unregistered name rejected');
  await assert.rejects(publicClient.simulateContract({address:config.portal,abi,functionName:'bridge',args:[record.namehash,'0x'+'ff'.repeat(32)],account:evm.account}));ok('Invalid field rejected');
  const tx=await evm.writeContract({address:config.portal,abi,functionName:'enter_noirname',args:[record.namehash,record.secretHash]});
  const receipt=await publicClient.waitForTransactionReceipt({hash:tx});
  const sent=readBridgeReceipt(receipt,config,abi,record);ok('Real Inbox receipt exposes leaf and index');
  const rediscovered=await findBridgeRecord(publicClient,config,abi,record);assert.equal(rediscovered.l1Tx,tx);assert.equal(rediscovered.messageIndex,sent.messageIndex);ok('A pre-send file automatically rediscovers the later mined transaction');
  vault.upsert(sent);await vault.persist();const reloaded=recovery();assert.equal(await reloaded.unlock(),true);
  const resumed=reloaded.records[0];assert.equal(resumed.messageIndex,sent.messageIndex);ok('Fresh recovery session restores the actual L1 message by signature');
  await waitForMessage(node,sent,{timeout:180000,advance:()=>node.mineBlock()});ok('L1 message available in Aztec');
  await assert.rejects(claimName({registry,owner,record:{...sent,secret:Fr.random().toString()}}));ok('Incorrect secret cannot claim');
  const claimed=await claimName({registry,owner,record:resumed});ok('Claim transaction mined');
  assert((await listClaimKeys(registry,owner)).includes(claimed.claimKey));ok('Wallet discovers private claim');
  const walletNames=await listVerifiedNames(registry,owner);assert.equal(walletNames[0].name,'alice.eth');assert.equal(walletNames[0].claimKey,claimed.claimKey);ok('Widget reads verified names from wallet notes without Ethereum or recovery');
  const freshWallet=await localWallet(node);
  try{
    const contracts=await attachContracts(freshWallet.wallet,node,config,readArtifact('aztec','registry'),readArtifact('aztec','app'));
    const rediscoveredNames=await listVerifiedNames(contracts.registry,freshWallet.owner);
    assert.equal(rediscoveredNames[0].name,'alice.eth');assert.equal(rediscoveredNames[0].claimKey,claimed.claimKey);
    ok('A fresh wallet/PXE session recovers the name from chain without app memory');
  }finally{await freshWallet.wallet.stop()}

  await assert.rejects(claimName({registry,owner,record:sent}));ok('L1 message cannot be consumed twice');
  const appReceipt=await appTransaction({wallet,registry,app,owner,key:claimed.claimKey});
  assert(appReceipt.txHash);ok('Application accepts authorized private claim');
  const tree=await buildAllowlist([namehash('alice.eth'),namehash('wrapped.eth')]);
  await appTransaction({wallet,registry,app,owner,key:claimed.claimKey,mode:'enter_allowlist',proof:tree.proof(0),allowedRoot:tree.root});ok('Allowlist proof accepted');
  await assert.rejects(appTransaction({wallet,registry,app,owner,key:claimed.claimKey,mode:'enter_allowlist',proof:tree.proof(1),allowedRoot:tree.root}));ok('Wrong allowlist path rejected');
  await appTransaction({wallet,registry,app,owner,key:claimed.claimKey,mode:'use_once',scope:new Fr(72)});
  await assert.rejects(appTransaction({wallet,registry,app,owner,key:claimed.claimKey,mode:'use_once',scope:new Fr(72)}));ok('One-use action rejects replay with fresh auth nonce');
  console.log(`\n${passed} end-to-end checks passed against Anvil + Aztec 5.2.0. Local protocol proving disabled by Aztec's local-network mode.`);
}
