import test from 'node:test';
import assert from 'node:assert/strict';
import {namehash,normalize} from 'viem/ens';
import {encodeName,decodeWalletNames} from '../src/name-labels.mjs';
function metadata(name){const {words,length}=encodeName(name),hash=namehash(name);return {claim:{namehash_hi:BigInt(hash.slice(0,34)),namehash_lo:BigInt('0x'+hash.slice(34)),claim_key:7n},chunks:Array.from({length:Math.ceil(length/93)},(_,i)=>({claim_key:7n,part:i,byte_length:length,words:words.slice(i*3,i*3+3)}))}}
test('Wallet private notes recover ASCII, Unicode and multi-chunk names without recovery secrets',()=>{
 for(const name of ['alice.eth',normalize('🦄.eth'),'a'.repeat(60)+'.'+'b'.repeat(60)+'.eth']){const {claim,chunks}=metadata(name);assert.equal(decodeWalletNames([claim],chunks.reverse())[0].name,name);}
});
test('Labels are bound to the actual claim namehash before display; corrupt or missing notes are ignored',()=>{
 const {claim,chunks}=metadata('alice.eth'),wrong=metadata('bob.eth');
 assert.deepEqual(decodeWalletNames([claim],wrong.chunks),[]);
 assert.deepEqual(decodeWalletNames([claim],[]),[]);
 assert.deepEqual(decodeWalletNames([claim],[...chunks,...chunks]),[]);
 assert.deepEqual(decodeWalletNames([claim],[{...chunks[0],words:[1n<<248n,0n,0n]}]),[]);
 assert.throws(()=>encodeName('a'.repeat(256)),/255/);
});
