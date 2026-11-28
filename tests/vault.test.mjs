import '../scripts/host.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {privateKeyToAccount} from 'viem/accounts';
import {createRecoverySession,seal,unseal,recoveryMessage} from '../src/vault.mjs';
import {RecoveryStore,mergeRecoveryRecords} from '../src/recovery-store.mjs';
const account=privateKeyToAccount('0x'+'1'.padStart(64,'0'));
const other=privateKeyToAccount('0x'+'2'.padStart(64,'0'));
const context={origin:'https://noirname.example',chainId:31337,deployment:'31337:portal:registry:42'};
const record={version:1,name:'alice.eth',namehash:'hash',secret:'private-test-secret',secretHash:'secret-hash',deployment:context.deployment,state:'prepared'};
function signer(who=account){let calls=0;return {account:who,getChainId:async()=>31337,
  signMessage:async({message})=>{calls++;return who.signMessage({message})},get calls(){return calls}}}
function storage(){const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),get size(){return map.size}}}
function store(wallet=signer(),disk=storage(),validate=async()=>{}){return new RecoveryStore({getWallet:async()=>wallet,context,storage:disk,validate})}

test('Wallet signature encrypts recovery and the same wallet restores it after a fresh signature',async()=>{
  const wallet=signer(),session=await createRecoverySession(wallet,context),box=await seal([record],session);
  assert.equal(box.version,2);assert.equal(session.key.extractable,false);
  assert.equal(wallet.calls,1);assert(!JSON.stringify(box).includes('alice.eth'));assert(!JSON.stringify(box).includes('private-test-secret'));
  const text=recoveryMessage(session.descriptor);assert.match(text,/does not send a transaction/);assert.match(text,/Keep this signature private/);
  const signature=await account.signMessage({message:text});assert(!JSON.stringify(box).includes(signature.slice(2)));
  const reopened=await unseal(JSON.parse(JSON.stringify(box)),wallet,context);
  assert.equal(wallet.calls,2);assert.deepEqual(reopened.records,[record]);
  const again=await seal([record],session);assert.notEqual(again.iv,box.iv);assert.notEqual(again.ciphertext,box.ciphertext);
});
test('Wrong wallet/domain/deployment are rejected before asking for a signature',async()=>{
  const box=await seal([record],await createRecoverySession(signer(),context)),wrong=signer(other),right=signer();
  await assert.rejects(unseal(box,wrong,context),/same Ethereum wallet/);assert.equal(wrong.calls,0);
  await assert.rejects(unseal(box,right,{...context,origin:'https://other.example'}));
  await assert.rejects(unseal(box,right,{...context,deployment:'other deployment'}));assert.equal(right.calls,0);
});
test('Ciphertext, header and IV tampering fail; legacy password files have a clear format error',async()=>{
  const wallet=signer(),session=await createRecoverySession(wallet,context),box=await seal([record],session);
  const changed=box.ciphertext.slice(0,-2)+(box.ciphertext.endsWith('00')?'01':'00');
  await assert.rejects(unseal({...box,ciphertext:changed},wallet,context,session),/Cannot unlock/);
  await assert.rejects(unseal({...box,iv:'00'.repeat(12)},wallet,context,session),/Cannot unlock/);
  await assert.rejects(unseal({...box,keyId:'00'.repeat(32)},wallet,context),/Cannot unlock/);
  await assert.rejects(unseal({...box,version:1},wallet,context),/older password-based/);
  await assert.rejects(unseal({...box,method:'none'},wallet,context));
});
test('Skip keeps prepared, sent and claimed progress in memory without signing or persisting',async()=>{
  const wallet=signer(),disk=storage(),vault=store(wallet,disk);vault.upsert(record);vault.skip();
  assert.equal(await vault.persist(),null);vault.upsert({...record,l1Tx:'tx',state:'sent'});await vault.persist();
  vault.upsert({...record,l1Tx:'tx',l2Tx:'l2',state:'claimed'});await vault.persist();
  assert.equal(wallet.calls,0);assert.equal(disk.size,0);assert.equal(vault.records[0].state,'claimed');
});
test('Download signs once, cached updates reuse the key, and a new page unlocks by signature',async()=>{
  const wallet=signer(),disk=storage(),vault=store(wallet,disk);vault.upsert(record);
  const first=await vault.backup();assert.equal(wallet.calls,1);assert.equal(first.version,2);
  vault.upsert({...record,l1Tx:'tx',state:'sent'});await vault.persist();assert.equal(wallet.calls,1);
  const fresh=store(wallet,disk);assert.equal(await fresh.unlock(),true);assert.equal(wallet.calls,2);assert.equal(fresh.records[0].l1Tx,'tx');
  const before=wallet.calls;vault.skip();vault.upsert({...record,l2Tx:'l2',state:'claimed'});await vault.persist();assert.equal(wallet.calls,before);
});
test('Cancelled signing does not enable recovery and Skip still works',async()=>{
  const wallet={account,getChainId:async()=>31337,signMessage:async()=>{throw {code:4001}}},disk=storage(),vault=store(wallet,disk);vault.upsert(record);
  await assert.rejects(vault.backup(),e=>e.code===4001);assert.equal(vault.enabled,false);assert.equal(disk.size,0);
  vault.skip();assert.equal(await vault.persist(),null);assert.equal(vault.records[0].secret,record.secret);
});
test('Import resumes saved progress, merges without downgrading and rejects invalid data atomically',async()=>{
  const wallet=signer(),disk=storage(),source=store(wallet);source.upsert(record);const box=await source.backup();
  const target=store(wallet,disk,async r=>{if(r.name==='invalid')throw new Error('Invalid record')});
  target.upsert({...record,state:'sent',l1Tx:'already sent'});
  const restored=await target.restore(box);assert.equal(restored[0].state,'sent');assert.equal(restored[0].l1Tx,'already sent');
  const snapshot=JSON.stringify(target.records),before=disk.getItem(target.storageKey(wallet));
  const broken=await seal([{...record,name:'invalid',secretHash:'other'}],target.session);
  await assert.rejects(target.restore(broken),/Invalid record/);assert.equal(JSON.stringify(target.records),snapshot);assert.equal(disk.getItem(target.storageKey(wallet)),before);
  assert.equal(mergeRecoveryRecords([{...record,state:'claimed',l2Tx:'l2'}],[record])[0].l2Tx,'l2');
});

test('Preview and cancelling a process switch leave the active vault and disk unchanged',async()=>{
 const wallet=signer(),disk=storage(),source=store(wallet);source.upsert({...record,name:'bob.eth',secretHash:'bob'});const box=await source.backup();
 const target=store(wallet,disk);target.upsert({...record,state:'sent',l1Tx:'current'});const before=JSON.stringify(target.records);
 const preview=await target.preview(box);assert.equal(preview.imported[0].name,'bob.eth');assert.equal(JSON.stringify(target.records),before);assert.equal(disk.size,0);assert.equal(target.enabled,false);
 await target.commit(preview);assert.equal(target.records.length,2);assert.equal(target.enabled,true);
});

test('Downloaded snapshot captures click-time records even if progress advances while signing',async()=>{
 const wallet=signer(),vault=store(wallet);vault.upsert(record);const snapshot=structuredClone(vault.records);
 vault.upsert({...record,state:'sent',l1Tx:'later transaction'});
 const box=await vault.backup(snapshot),opened=await unseal(box,wallet,context,vault.session);
 assert.equal(opened.records[0].state,'prepared');assert.equal(vault.records[0].state,'sent');
});
