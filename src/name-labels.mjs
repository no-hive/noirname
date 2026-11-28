import {namehash,normalize} from 'viem/ens';
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
export function encodeName(name){
  const bytes=encoder.encode(name);
  if(!bytes.length||bytes.length>255)throw new Error('ENS name must fit in 255 UTF-8 bytes.');
  const words=Array.from({length:9},(_,i)=>BigInt('0x'+Array.from(bytes.slice(i*31,i*31+31),b=>b.toString(16).padStart(2,'0')).join('').padEnd(62,'0')));
  return {words,length:bytes.length};
}
const value=x=>BigInt(x?.toBigInt?.()??x);
export function decodeWalletNames(claims,chunks){
  const available=[];
  for(const claim of claims){
    try{
      const key=value(claim.claim_key).toString(),parts=chunks.filter(c=>value(c.claim_key).toString()===key).sort((a,b)=>Number(value(a.part)-value(b.part)));
      const length=Number(value(parts[0]?.byte_length??0));
      if(length<1||length>255||parts.length!==Math.ceil(length/93))continue;
      const bytes=[];
      for(let i=0;i<parts.length;i++){
        const p=parts[i];if(Number(value(p.part))!==i||Number(value(p.byte_length))!==length)throw new Error('Invalid name chunks');
        for(const word of p.words){const n=value(word);if(n<0n||n>=1n<<248n)throw new Error('Invalid name word');const hex=n.toString(16).padStart(62,'0');bytes.push(...hex.match(/../g).map(b=>parseInt(b,16)))}
      }
      const name=decoder.decode(Uint8Array.from(bytes.slice(0,length)));
      const hash='0x'+value(claim.namehash_hi).toString(16).padStart(32,'0')+value(claim.namehash_lo).toString(16).padStart(32,'0');
      if(normalize(name)!==name||namehash(name)!==hash)continue;
      available.push({name,namehash:hash,claimKey:'0x'+BigInt(key).toString(16).padStart(64,'0')});
    }catch{/* Malformed private display metadata never becomes a verified label. */}
  }
  return available;
}
