import {Contract} from '@aztec/aztec.js/contracts';
import {loadContractArtifact} from '@aztec/aztec.js/abi';
import {AztecAddress} from '@aztec/stdlib/aztec-address';
import {Fr} from '@aztec/foundation/curves/bn254';
import {computeSecretHash} from '@aztec/stdlib/hash';
import {isL1ToL2MessageReady} from '@aztec/aztec.js/messaging';
import {decodeEventLog,decodeFunctionData} from 'viem';
import {encodeName,decodeWalletNames} from './name-labels.mjs';
import {namehash, normalize} from 'viem/ens';
import {splitNamehash, deriveClaimKey, claimCapsule} from './claims.mjs';

export {Fr, AztecAddress, loadContractArtifact};
export function normalizedName(input) {
  const name = normalize(input.trim());
  if (!name || !name.includes('.')) throw new Error('Enter a complete ENS name.');
  encodeName(name);
  return {name, namehash:namehash(name)};
}
export function deploymentId(config) {
  return `${config.chainId}:${config.portal.toLowerCase()}:${config.registry}:${config.rollupVersion}`;
}
export async function newRecovery(config, input) {
  const {name,namehash:hash} = normalizedName(input);
  let secret = Fr.random();
  while (secret.isZero()) secret = Fr.random();
  return {version:1, deployment:deploymentId(config), name, namehash:hash,
    secret:secret.toString(), secretHash:(await computeSecretHash(secret)).toString(), state:'prepared'};
}
export function readBridgeReceipt(receipt, config, abi, recovery) {
  if (receipt.status !== 'success') throw new Error('Ethereum transaction reverted.');
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== config.portal.toLowerCase()) continue;
    let event;
    try {event = decodeEventLog({abi,data:log.data,topics:log.topics})} catch {continue}
    if (event.eventName !== 'NameBridged') continue;
    const a = event.args;
    if (a.nameHash.toLowerCase() !== recovery.namehash.toLowerCase() ||
        a.secretHash.toLowerCase() !== recovery.secretHash.toLowerCase()) continue;
    return {...recovery, state:'sent', l1Tx:receipt.transactionHash,
      messageIndex:a.messageIndex.toString(), messageHash:a.messageHash};
  }
  throw new Error('Receipt does not contain the expected NoirName message.');
}
export async function validateRecovery(config, recovery) {
  if (recovery.version !== 1 || recovery.deployment !== deploymentId(config))
    throw new Error('This recovery file belongs to a different deployment.');
  if (normalizedName(recovery.name).namehash !== recovery.namehash) throw new Error('Invalid namehash.');
  const secret = Fr.fromString(recovery.secret);
  if (secret.isZero() || (await computeSecretHash(secret)).toString() !== recovery.secretHash)
    throw new Error('Invalid recovery secret.');
}
export async function attachContracts(wallet, node, config, rawRegistry, rawApp) {
  const address = AztecAddress.fromStringUnsafe(config.registry);
  const appAddress = AztecAddress.fromStringUnsafe(config.app);
  const registryArtifact = loadContractArtifact(rawRegistry);
  const appArtifact = loadContractArtifact(rawApp);
  for (const [addr,artifact] of [[address,registryArtifact],[appAddress,appArtifact]]) {
    const instance = await node.getContract(addr);
    if (!instance) throw new Error(`Contract not deployed: ${addr}`);
    await wallet.registerContract(instance, artifact);
  }
  return {registry:Contract.at(address,registryArtifact,wallet),app:Contract.at(appAddress,appArtifact,wallet)};
}
export async function checkNetwork(node, publicClient, config) {
  const info = await node.getNodeInfo();
  if (await publicClient.getChainId() !== config.chainId || info.l1ChainId !== config.chainId ||
      info.rollupVersion !== config.rollupVersion || info.nodeVersion !== config.sdkVersion ||
      info.l1ContractAddresses.registryAddress.toString().toLowerCase() !== config.aztecGovernance.toLowerCase())
    throw new Error('Deployment and connected network do not match. Restart with the correct configuration.');
  return info;
}
export async function waitForMessage(node, record, {timeout=600000, onStatus=()=>{}, advance}={}) {
  const deadline = Date.now()+timeout;
  while (Date.now()<deadline) {
    if (await isL1ToL2MessageReady(node,Fr.fromString(record.messageHash))) return;
    onStatus('Waiting for the message to reach Aztec…');
    if (advance) await advance();
    await new Promise(resolve=>setTimeout(resolve,2000));
  }
  throw new Error('Message is still pending. Your recovery file is safe; retry Claim later.');
}
export async function claimName({registry,owner,record}) {
  const [hi,lo] = splitNamehash(record.namehash);
  const label=encodeName(record.name);
  const {receipt} = await registry.methods.claim(hi,lo,Fr.fromString(record.secret),BigInt(record.messageIndex),label.words,label.length).send({from:owner});
  const key = await deriveClaimKey(Fr.fromString(record.secret),record.messageIndex,record.namehash);
  return {...record,state:'claimed',owner:owner.toString(),claimKey:key.toString(),l2Tx:receipt.txHash.toString()};
}
export async function listClaimKeys(registry,owner) {
  const keys=[];
  for (let page=0;page<1000;page++) {
    const {result:[items,count]} = await registry.methods.list_claim_keys(owner,page).simulate({from:owner});
    keys.push(...items.slice(0,Number(count)).map(value=>(value instanceof Fr?value:new Fr(BigInt(value))).toString()));
    if (Number(count)<10) return keys;
  }
  throw new Error('Claim pagination limit exceeded.');
}
export async function appTransaction({wallet,registry,app,owner,key,mode='enter',scope=new Fr(1),proof,allowedRoot}) {
  const nonce=Fr.random();
  const selected = mode==='enter' ? registry.methods.assert_has_claim(owner,scope,nonce)
    : mode==='use_once' ? registry.methods.use_claim_once(owner,scope,nonce)
    : mode==='enter_allowlist' ? registry.methods.assert_in_set(owner,allowedRoot,scope,nonce)
    : null;
  if (!selected) throw new Error('Unsupported action');
  const auth=await wallet.createAuthWit(owner,{caller:app.address,call:await selected.getFunctionCall()});
  const capsule=await claimCapsule({registry:registry.address,owner,app:app.address,scope,nonce,key:Fr.fromString(key),proof});
  const {receipt}=await app.methods[mode](scope,nonce).with({authWitnesses:[auth],capsules:[capsule]}).send({from:owner});
  return receipt;
}

export async function listVerifiedNames(registry,owner){
  async function pages(method){const all=[];for(let page=0;page<1000;page++){const {result:[items,count]}=await registry.methods[method](owner,page).simulate({from:owner});all.push(...items.slice(0,Number(count)));if(Number(count)<10)return all}throw new Error('Claim pagination limit exceeded.');}
  const claims=await pages('list_claims'),chunks=await pages('list_name_chunks');
  return decodeWalletNames(claims,chunks);
}
// A pre-send recovery file can rediscover a later mined transaction without manual hashes.
export async function findBridgeRecord(client,config,abi,record,{onStatus=()=>{}}={}){
  if(record.l1Tx){
    const receipt=await client.waitForTransactionReceipt({hash:record.l1Tx,timeout:120000});
    return readBridgeReceipt(receipt,config,abi,record);
  }
  const start=record.searchFromBlock??config.portalDeploymentBlock;
  if(start===undefined)throw new Error('Deployment has no recovery scan start block. Update the deployment configuration.');
  const end=await client.getBlockNumber({cacheTime:0});
  const event=abi.find(item=>item.type==='event'&&item.name==='NameBridged');
  for(let from=BigInt(start);from<=end;from+=2000n){
    onStatus('Checking Ethereum for an existing transaction…');
    const to=from+1999n>end?end:from+1999n;
    const logs=await client.getLogs({address:config.portal,event,args:{nameHash:record.namehash},fromBlock:from,toBlock:to});
    for(const log of logs){if(log.args.secretHash?.toLowerCase()===record.secretHash.toLowerCase())return readBridgeReceipt(await client.getTransactionReceipt({hash:log.transactionHash}),config,abi,record);}
  }
  // Local nodes and RPCs supporting full pending blocks can recover a not-yet-mined submission too.
  try{
    const pending=await client.getBlock({blockTag:'pending',includeTransactions:true});
    for(const tx of pending.transactions){
      if(typeof tx!=='object'||tx.to?.toLowerCase()!==config.portal.toLowerCase())continue;
      let call;try{call=decodeFunctionData({abi,data:tx.input})}catch{continue;}
      if(['bridge','enter_noirname'].includes(call.functionName)&&call.args[0].toLowerCase()===record.namehash.toLowerCase()&&call.args[1].toLowerCase()===record.secretHash.toLowerCase())return {...record,l1Tx:tx.hash};
    }
  }catch{/* RPC may not expose its mempool. The UI still never resends a known transaction hash. */}
  return record;
}
