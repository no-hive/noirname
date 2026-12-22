// DOM acceptance tests: real UI and recovery crypto, mocked wallet/network boundaries.
// Real L1/L2 behavior is covered separately by tests/e2e.mjs.
import '../scripts/host.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {Window} from 'happy-dom';
import {privateKeyToAccount} from 'viem/accounts';
import {RecoveryStore} from '../src/recovery-store.mjs';
const account=privateKeyToAccount('0x'+'1'.padStart(64,'0'));
const config={local:false,chainId:31337,portal:'0x'+'a'.repeat(40),registry:'registry',app:'app',rollupVersion:1};
const deployment='deployment',key='0x'+'7'.padStart(64,'0'),tx='0x'+'1'.repeat(64),l2='0x'+'2'.repeat(64);
let passed=0;const ok=m=>console.log(`PASS UI ${++passed}: ${m}`);
// Keep Node alive while VM/WebCrypto work drains; fail visibly if the suite stalls.
const deadline=setTimeout(()=>{console.error(`UI suite timed out after ${passed} scenarios`);process.exit(1)},30000);
const tick=()=>new Promise(r=>setTimeout(r,5));
async function until(fn){for(let i=0;i<150;i++){if(fn())return;await tick()}throw new Error('UI did not reach expected state');}
async function app(path,chain={names:[]}){
 const w=new Window({url:'http://localhost:5173'+path});w.document.body.innerHTML=path.startsWith('/inline-test')?'<div id="app" data-widget="inline"></div>':'<div id="app"></div>';
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const calls={ethereum:0,aztec:0,send:0,claim:0,confirm:0,sign:0};let downloaded;
 const wallet={account,signMessage:async args=>{calls.sign++;return account.signMessage(args)},writeContract:async()=>{calls.send++;return tx}};
 const node={};const publicClient={getBlockNumber:async()=>1n,readContract:async()=>account.address,simulateContract:async()=>({request:{}}),waitForTransactionReceipt:async()=>({transactionHash:tx})};
 const connected={owner:{toString:()=> 'aztec-owner'},registry:{},app:{},wallet:{},disconnect:async()=>{}};
 const makeRecord=name=>({name,namehash:'hash-'+name,secret:'secret-'+name,secretHash:'secret-hash-'+name,state:'prepared',deployment,version:1});
 const protocol={normalizedName:name=>{if(name==='invalid')throw new Error('Invalid ENS name');return {name,namehash:'hash-'+name}},newRecovery:async(_c,n)=>makeRecord(n),validateRecovery:async()=>{},deploymentId:()=>deployment,
 readBridgeReceipt:(_r,_c,_a,r)=>({...r,state:'sent',l1Tx:tx,messageIndex:'1',messageHash:'message'}),waitForMessage:async()=>{},findBridgeRecord:async(_p,_c,_a,r)=>r,
 listClaimKeys:async()=>chain.names.map(n=>n.claimKey),listVerifiedNames:async()=>chain.names,
 claimName:async({record})=>{calls.claim++;if(chain.rejectClaim)throw new Error('Claim rejected');chain.names.push({name:record.name,claimKey:key});return {...record,state:'claimed',l2Tx:l2,claimKey:key}},
 appTransaction:async()=>{calls.confirm++;if(chain.rejectConfirm)throw new Error('Transaction rejected');return {txHash:l2}},Fr:{fromString:()=>({})}};
 const wallets={clients:()=>({node,publicClient}),connectEthereum:async(_config,_ctx,options)=>{assert.equal(options.injected,!config.local);calls.ethereum++;if(chain.rejectEthereum)throw new Error('Wallet request rejected');return wallet},connectAztec:async()=>{calls.aztec++;return connected}};
 const navigation=await import('../src/navigation.mjs');
 const exportsByModule={'./style.css':{},'./wallets.mjs':wallets,'./protocol.mjs':protocol,'./claims.mjs':{deriveClaimKey:async()=>({toString:()=>key})},'./recovery-store.mjs':{RecoveryStore},'./vault.mjs':await import('../src/vault.mjs'),'./navigation.mjs':navigation};
 const U=class extends URL{};U.createObjectURL=blob=>{downloaded=blob;return 'blob:recovery'};U.revokeObjectURL=()=>{};
 w.HTMLAnchorElement.prototype.click=function(){};
 const context=vm.createContext({window:w,document:w.document,location:w.location,history:w.history,localStorage:w.localStorage,URL:U,URLSearchParams,Blob,structuredClone,console,setTimeout,clearTimeout,
 fetch:async url=>({ok:true,json:async()=>url==='/config.json'?config:url.includes('portal')?{abi:[]}:{} })});
 const module=new vm.SourceTextModule(fs.readFileSync(new URL('../src/ui.mjs',import.meta.url),'utf8'),{context});
 await module.link(async name=>{const values=exportsByModule[name];if(!values)throw new Error('Unexpected module '+name);return new vm.SyntheticModule(Object.keys(values),function(){for(const [k,v]of Object.entries(values))this.setExport(k,v)},{context})});await module.evaluate();
 const doc=w.document;
 const find=(label,scope='button')=>[...doc.querySelectorAll(scope)].find(b=>b.textContent===label);
 async function click(label,scope='button'){await until(()=>find(label,scope)&&!find(label,scope).disabled);find(label,scope).click();await tick();}

 async function at(label){await until(()=>doc.querySelector('.panel.active')?.getAttribute('aria-label')===label);await until(()=>!doc.querySelector('.panel.active button.primary')?.disabled);}
 return {w,doc,calls,chain,find,click,at,wallet,makeRecord,get downloaded(){return downloaded},async close(){await w.happyDOM.close()}};
}
const denied=await app('/app/',{names:[],rejectEthereum:true});
await denied.click('Use wallet extension');await until(()=>denied.doc.querySelector('.status').textContent==='Wallet request rejected');assert.equal(denied.doc.querySelector('.active').getAttribute('aria-label'),'Connect Ethereum');assert.equal(denied.doc.querySelector('dialog'),null);await denied.close();ok('Extension rejection stays on the single-button connection step without an app warning');
const chain={names:[]};
const empty=await app('/inline-test/',chain);assert.equal(empty.doc.querySelector('.backup'),null);assert.equal(empty.doc.querySelector('header'),null);assert.equal(empty.find('Verify a name','a'),undefined);
await empty.click('Connect Aztec');await empty.at('Choose a name');const link=empty.find('Verify a name','a');assert.equal(new URL(link.href).pathname,'/app/');assert.match(new URL(link.href).searchParams.get('return'),/\/widget\//);assert.equal(empty.calls.ethereum,0);ok('Empty widget uses only Aztec and sends new names to our App');await empty.close();
const ui=await app('/app/',chain);assert(ui.find('Save recovery file').disabled);assert.equal(ui.doc.querySelectorAll('.active .controls button').length,1);assert.equal(ui.doc.querySelector('.active .description').hidden,true);assert.equal(ui.doc.querySelector('.journal'),null);assert.deepEqual([...ui.doc.querySelectorAll('.backup-module h2')].map(e=>e.textContent),['Download','Upload']);assert.equal(ui.doc.querySelector('.backup').previousElementSibling.className,'process');assert(ui.doc.querySelector('.upload-module .recovery-drop'));assert(!ui.doc.body.textContent.includes('Skip'));
await ui.click('Use wallet extension');assert.equal(ui.calls.ethereum,1);assert.equal(ui.doc.querySelector('dialog'),null);await ui.at('Name + Check');ok('One Use wallet extension button connects directly; no Activity or preliminary dialog');
ui.doc.querySelector('.field').value='invalid';await ui.click('Check');await until(()=>ui.doc.querySelector('.status').textContent==='Invalid ENS name');assert.equal(ui.doc.querySelector('.active').getAttribute('aria-label'),'Name + Check');
ui.doc.querySelector('.field').value='alice.eth';await ui.click('Check');await ui.at('Send');assert.equal(ui.find('Save recovery file').disabled,false);assert.equal(ui.doc.querySelectorAll('.panel').length,5);
const completed=ui.doc.querySelector('.step-tab');completed.click();await tick();assert.equal(ui.doc.querySelector('.active').getAttribute('aria-label'),'Connect Ethereum');assert(!ui.find('Use wallet extension'));await ui.click('Resume current step');await ui.at('Send');ok('Invalid names stay at Check and completed steps open read-only');
await ui.click('Save recovery file');assert.equal(ui.doc.querySelector('dialog'),null);await until(()=>ui.downloaded);const backup=JSON.parse(await ui.downloaded.text());assert.equal(ui.calls.sign,1);await until(()=>!ui.find('Save recovery file').disabled);await ui.click('Save recovery file');assert.equal(ui.doc.querySelector('dialog'),null);await until(()=>!ui.find('Save recovery file').disabled);assert.equal(ui.calls.sign,1);ok('Recovery downloads immediately after signing and repeated downloads reuse the key');
assert.match(ui.doc.querySelector('.step-info').textContent,/0 ETH/);await ui.click('Send');assert.equal(ui.doc.querySelector('dialog'),null);await ui.at('Connect Aztec & claim');assert.equal(ui.calls.send,1);assert.match(ui.doc.querySelector('.backup-snapshot').textContent,/outdated/);assert(!ui.doc.body.textContent.includes('Recover transaction'));ok('Send advances to live claim status with one transaction and an outdated snapshot indication');
chain.rejectClaim=true;await ui.click('Connect & claim');await until(()=>ui.doc.querySelector('.status').textContent==='Claim rejected');assert.equal(ui.doc.querySelector('.active').getAttribute('aria-label'),'Connect Aztec & claim');
chain.rejectClaim=false;await ui.click('Claim');await ui.at('Verified');assert.equal(ui.calls.send,1);assert.equal(ui.find('Return to site','a').getAttribute('href'),'http://localhost:5173/widget/?resume=1');ok('A rejected claim stays on Claim; retry reaches Verified without another L1 send');
await ui.click('Verify another name');await ui.at('Name + Check');assert.equal(ui.calls.ethereum,1);await ui.close();
const widget=await app('/inline-test/',chain);await widget.click('Connect Aztec');await widget.at('Choose a name');assert.equal(widget.doc.querySelector('input[type=radio]').checked,true);assert.equal(widget.calls.ethereum,0);assert.equal(widget.doc.querySelector('.backup'),null);assert.equal(new URL(widget.find('Verify a new name','a').href).pathname,'/app/');await widget.click('Continue');await widget.at('Confirm');
assert.match(widget.doc.querySelector('.step-info').textContent,/site-specific/);chain.rejectConfirm=true;await widget.click('Confirm');await until(()=>widget.doc.querySelector('.status').textContent==='Transaction rejected');assert.equal(widget.doc.querySelector('.active').getAttribute('aria-label'),'Confirm');chain.rejectConfirm=false;await widget.click('Confirm');await widget.at('Done');assert.match(widget.doc.querySelector('.status').textContent,/0x222/);await widget.click('Choose another name');await widget.at('Choose a name');assert.equal(widget.calls.ethereum,0);ok('Fresh widget reads wallet names, handles rejected confirmation and rereads after Done');await widget.close();
// Import a prepared file into a separate App runtime, then cancel switching to another name.
const restored=await app('/app/');
async function drop(box){const event=new restored.w.Event('drop',{bubbles:true,cancelable:true});Object.defineProperty(event,'dataTransfer',{value:{files:[new File([JSON.stringify(box)],'recovery.json',{type:'application/json'})]}});restored.doc.querySelector('.upload-module .recovery-drop').dispatchEvent(event);await tick();}
await drop(backup);await restored.at('Send');assert.match(restored.doc.querySelector('.status').textContent,/alice.eth/);
const memory=new Map(),other=new RecoveryStore({getWallet:async()=>restored.wallet,context:{origin:'http://localhost:5173',chainId:31337,deployment},validate:async()=>{},storage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}});other.upsert(restored.makeRecord('bob.eth'));const another=await other.backup();
await drop(another);await until(()=>restored.doc.querySelector('dialog h2')?.textContent==='Switch process?');await restored.click('Keep current process','dialog button');await until(()=>!restored.doc.querySelector('.recovery-drop').disabled);assert.match(restored.doc.querySelector('.status').textContent,/alice.eth/);assert.match(restored.doc.querySelector('.upload-module .backup-status').textContent,/Nothing was replaced/);ok('Upload from the first screen resumes Send; cancelling a different process keeps the current one');
const claimedStore=new RecoveryStore({getWallet:async()=>restored.wallet,context:{origin:'http://localhost:5173',chainId:31337,deployment},validate:async()=>{},storage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}});
claimedStore.upsert({...restored.makeRecord('alice.eth'),state:'claimed',l1Tx:tx,messageIndex:'1',messageHash:'message',l2Tx:l2});
restored.chain.names.push({name:'alice.eth',claimKey:key});
await drop(await claimedStore.backup());await restored.at('Connect Aztec & claim');await restored.click('Connect & claim');await restored.at('Verified');assert.equal(restored.calls.claim,0);ok('Imported claimed flags are rechecked in Aztec and an existing wallet claim skips a new transaction');
claimedStore.upsert(restored.makeRecord('bob.eth'));
await drop(await claimedStore.backup());await until(()=>restored.doc.querySelector('dialog h2'));await until(()=>restored.doc.querySelector('dialog h2')?.textContent==='Choose a name to resume');await restored.click('bob.eth · Send','dialog button');await until(()=>restored.doc.querySelector('dialog h2')?.textContent==='Switch process?');await restored.click('Switch process','dialog button');await restored.at('Send');assert.match(restored.doc.querySelector('.status').textContent,/bob.eth/);ok('Multi-name Upload chooses a name and only switches the active process after confirmation');await restored.close();
config.local=true;
const local=await app('/app/');await local.click('Connect Wallet');await local.at('Name + Check');assert.equal(local.calls.ethereum,1);assert.equal(local.calls.aztec,1);assert.equal(local.doc.querySelector('.field').value,'alice.eth');assert.match(local.doc.body.textContent,/Test Wallet connected/);
await local.click('Check');await local.at('Send');await local.click('Send');await until(()=>local.doc.querySelector('dialog h2')?.textContent==='Test Wallet');await local.click('Cancel','dialog button');await until(()=>local.doc.querySelector('.status').textContent==='Test Wallet request cancelled.');assert.equal(local.calls.send,0);await local.click('Send');await local.click('Confirm','dialog button');await local.at('Connect Aztec & claim');assert.equal(local.calls.send,1);await local.close();ok('Test Wallet connects both accounts and requires confirmation before sending');
const existing=await app('/app/',{names:[{name:'alice.eth',claimKey:key}]});await existing.click('Connect Wallet');await existing.at('Name + Check');await existing.click('Check');await existing.at('Verified');assert.equal(existing.calls.send,0);assert.equal(existing.calls.claim,0);assert.match(existing.doc.querySelector('.status').textContent,/Existing private claim/);await existing.close();ok('An existing verified wallet name skips creating another claim');
clearTimeout(deadline);console.log(`${passed} DOM flow scenarios passed (mock wallet/network boundaries).`);
