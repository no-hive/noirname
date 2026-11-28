import {createRecoverySession,seal,unseal} from './vault.mjs';
const rank={prepared:0,sent:1,claimed:2};
export function mergeRecoveryRecords(...lists){
  const merged=new Map();
  for(const r of lists.flat()){
    const prior=merged.get(r.secretHash);
    if(prior&&(prior.namehash!==r.namehash||prior.deployment!==r.deployment))throw new Error('Conflicting recovery records.');
    merged.set(r.secretHash,prior&&(rank[prior.state]??0)>(rank[r.state]??0)?{...r,...prior}:{...prior,...r});
  }
  return [...merged.values()];
}
export class RecoveryStore{
  records=[];session=null;enabled=false;
  constructor({getWallet,context,validate,storage}){Object.assign(this,{getWallet,context,validate,storage})}
  storageKey(wallet){return `noirname:v2:${this.context.deployment}:${wallet.account.address.toLowerCase()}`}
  upsert(r){this.records=mergeRecoveryRecords(this.records,[r]);return this.records.find(x=>x.secretHash===r.secretHash)}
  skip(){this.enabled=false}
  async checked(records){for(const r of records)await this.validate(r);return records}
  async unlock(){
    const wallet=await this.getWallet(),stored=this.storage.getItem(this.storageKey(wallet));
    if(!stored)return false;
    const opened=await unseal(JSON.parse(stored),wallet,this.context,this.session);
    const records=mergeRecoveryRecords(this.records,await this.checked(opened.records));
    this.records=records;this.session=opened.session;this.enabled=true;return true;
  }
  async backup(snapshot=this.records){
    if(!this.session){
      const unlocked=await this.unlock();
      if(!unlocked)this.session=await createRecoverySession(await this.getWallet(),this.context);
    }
    this.enabled=true;await this.persist();return seal(snapshot,this.session);
  }
  async persist(){
    if(!this.enabled||!this.session)return null;
    const wallet=await this.getWallet();
    if(wallet.account.address.toLowerCase()!==this.session.descriptor.context.wallet)throw new Error('Recovery wallet changed. Reconnect the original wallet.');
    const box=await seal(this.records,this.session);this.storage.setItem(this.storageKey(wallet),JSON.stringify(box));return box;
  }
  async preview(box){
    const wallet=await this.getWallet(),opened=await unseal(box,wallet,this.context,this.session);
    const imported=await this.checked(opened.records);if(!imported.length)throw new Error('The recovery file has no names.');
    return {imported,session:opened.session};
  }
  async commit(preview){
    const records=mergeRecoveryRecords(this.records,preview.imported);
    const wallet=await this.getWallet(),merged=await seal(records,preview.session);
    this.storage.setItem(this.storageKey(wallet),JSON.stringify(merged));
    this.records=records;this.session=preview.session;this.enabled=true;
    return preview.imported.map(r=>this.records.find(x=>x.secretHash===r.secretHash));
  }
  async restore(box){return this.commit(await this.preview(box))}
}
