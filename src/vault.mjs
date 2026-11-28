import {recoverMessageAddress,isAddress} from 'viem';
const encoder=new TextEncoder(),decoder=new TextDecoder();
const FORMAT='noirname-vault',METHOD='personal_sign+HKDF-SHA-256+AES-256-GCM';
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const unhex=value=>{if(typeof value!=='string'||!/^([a-f0-9]{2})+$/i.test(value))throw new Error('Invalid recovery data.');return Uint8Array.from(value.match(/../g),v=>parseInt(v,16))};
const order=0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
function normalizedSignature(signature){
  if(typeof signature!=='string'||!/^0x[0-9a-f]{130}$/i.test(signature))throw new Error('This wallet did not return a supported EOA message signature.');
  const raw=signature.slice(2);let s=BigInt('0x'+raw.slice(64,128)),parity=parseInt(raw.slice(128),16);
  if(parity===27||parity===28)parity-=27;
  if(parity!==0&&parity!==1)throw new Error('Unsupported wallet signature.');
  if(s>order/2n){s=order-s;parity^=1}
  return '0x'+raw.slice(0,64).toLowerCase()+s.toString(16).padStart(64,'0')+(parity+27).toString(16);
}
function contextFor(wallet,context){
  const address=wallet.account?.address;
  if(!isAddress(address))throw new Error('Connect the Ethereum wallet used for recovery.');
  const origin=new URL(context.origin);
  if(!['http:','https:'].includes(origin.protocol)||origin.origin!==context.origin||!Number.isSafeInteger(context.chainId)||context.chainId<=0||typeof context.deployment!=='string'||!context.deployment)
    throw new Error('Invalid recovery context.');
  return {origin:origin.origin,chainId:context.chainId,deployment:context.deployment,wallet:address.toLowerCase()};
}
function header(context,keyId){return {format:FORMAT,version:2,method:METHOD,keyId,context}}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function recoveryMessage(descriptor){
  const c=descriptor.context;
  return ['NoirName recovery file','',
    'Sign to create or unlock your encrypted NoirName recovery file.',
    'This does not send a transaction, spend funds, or grant token access.',
    'Keep this signature private: it can unlock this recovery file.','',
    `NoirName origin: ${c.origin}`,`Ethereum chain ID: ${c.chainId}`,`Wallet: ${c.wallet}`,
    `Deployment: ${c.deployment}`,`Recovery key ID: ${descriptor.keyId}`].join('\n');
}
export function inspectRecovery(envelope){
  if(envelope?.format===FORMAT&&envelope.version===1)throw new Error('This is an older password-based file. Use the previous app version to restore it; wallet signatures cannot decrypt that format.');
  if(envelope?.format!==FORMAT||envelope.version!==2||envelope.method!==METHOD||!/^([a-f0-9]{64})$/.test(envelope.keyId??'')||
    !/^[a-f0-9]{24}$/.test(envelope.iv??'')||typeof envelope.ciphertext!=='string'||envelope.ciphertext.length<32||envelope.ciphertext.length>2000000)
    throw new Error('Invalid wallet-signed recovery file.');
  const c=envelope.context;
  if(!c||!isAddress(c.wallet)||c.wallet!==c.wallet.toLowerCase())throw new Error('Invalid recovery wallet.');
  return header({origin:c.origin,chainId:c.chainId,deployment:c.deployment,wallet:c.wallet},envelope.keyId);
}
export async function createRecoverySession(wallet,context,descriptor){
  const expected=contextFor(wallet,context);
  const spec=descriptor??header(expected,hex(crypto.getRandomValues(new Uint8Array(32))));
  if(!same(spec.context,expected))throw new Error('Use the same Ethereum wallet, NoirName domain and deployment as this recovery file.');
  if(wallet.getChainId&&await wallet.getChainId()!==expected.chainId)throw new Error('Switch your Ethereum wallet to the recovery network.');
  const message=recoveryMessage(spec);
  const signature=normalizedSignature(await wallet.signMessage({account:wallet.account,message}));
  if((await recoverMessageAddress({message,signature})).toLowerCase()!==expected.wallet)throw new Error('Recovery signature does not match the connected Ethereum wallet.');
  const bytes=unhex(signature.slice(2));
  const material=await crypto.subtle.importKey('raw',bytes,'HKDF',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:unhex(spec.keyId),info:encoder.encode(JSON.stringify(spec))},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  bytes.fill(0);
  return Object.freeze({descriptor:spec,key});
}
export async function seal(records,session){
  if(!Array.isArray(records)||!session?.key||!session.descriptor)throw new Error('Unlock recovery with your Ethereum wallet first.');
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(JSON.stringify(session.descriptor))},session.key,encoder.encode(JSON.stringify(records)));
  return {...session.descriptor,iv:hex(iv),ciphertext:hex(new Uint8Array(cipher))};
}
export async function unseal(envelope,wallet,context,session){
  const descriptor=inspectRecovery(envelope),expected=contextFor(wallet,context);
  if(!same(descriptor.context,expected))throw new Error('Use the same Ethereum wallet, NoirName domain and deployment as this recovery file.');
  const active=session&&same(session.descriptor,descriptor)?session:await createRecoverySession(wallet,context,descriptor);
  let bytes;
  try {bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:unhex(envelope.iv),additionalData:encoder.encode(JSON.stringify(descriptor))},active.key,unhex(envelope.ciphertext))}
  catch {throw new Error('Cannot unlock recovery. The file is damaged or this wallet did not reproduce the original signature.');}
  const records=JSON.parse(decoder.decode(bytes));if(!Array.isArray(records)||records.length>1000)throw new Error('Invalid recovery records.');
  return {records,session:active};
}
