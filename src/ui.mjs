import './style.css';
import {clients,connectEthereum,connectAztec} from './wallets.mjs';
import {normalizedName,newRecovery,validateRecovery,readBridgeReceipt,waitForMessage,claimName,listClaimKeys,listVerifiedNames,findBridgeRecord,appTransaction,deploymentId,Fr} from './protocol.mjs';
import {deriveClaimKey} from './claims.mjs';
import {RecoveryStore} from './recovery-store.mjs';
import {inspectRecovery} from './vault.mjs';
import {registrationUrl,safeReturnUrl,requestingSite,noirnameOrigin} from './navigation.mjs';
const root=document.querySelector('#app'),inlineWidget=root?.dataset.widget==='inline';
const widget=inlineWidget||location.pathname.startsWith('/widget');
if(window.self!==window.top)throw new Error('Open NoirName directly or use the embed.js launcher.');
root.classList.add('noirname-runtime');if(inlineWidget)root.classList.add('inline-widget');
root.innerHTML='<main class="shell"><header><h1><a href="/">NoirName</a></h1><nav><a href="https://noirname.mintlify.site/" target="_blank" rel="noopener">Docs</a><a href="https://github.com/no-hive/noirname" target="_blank" rel="noopener">Github</a></nav></header><div class="workspace"><div class="process"><div class="blocks" aria-label="Verification progress"></div><footer><span id="links"></span><span id="time"></span></footer></div></div></main>';
if(inlineWidget)root.querySelector('header').remove();
const blocks=root.querySelector('.blocks'),workspace=root.querySelector('.workspace'),links=root.querySelector('#links'),time=root.querySelector('#time');
let config,ctx,abi,rawRegistry,rawApp,evm,aztec,vault,requester,returnTo;
let step=0,frontier=0,busy=false,backupBusy=false,record,selected,names=[],widgetReceipt,backupStamp,backupMessage='',backupTarget='',monitor,messageReady=false;
const messages=new Map();
const descriptions=widget?[
  'Connect your Aztec wallet.',
  'Choose a verified name.',
  'Confirm your proof.',
  'Verified.'
]:[
  '',
  'Enter your ENS name.',
  'Send your ownership proof.',
  'Claim your name on Aztec.',
  'Your name is verified.'
];
const titles=widget?['Connect Aztec','Choose a name','Confirm','Done']:['Connect Ethereum','Name + Check','Send','Connect Aztec & claim','Verified'];
const colors=widget?['#d4ff28','#a791cf','#d4ff28','#d9b84b']:['#627eea','#6fa3d9','#a791cf','#d4ff28','#d9b84b'];
function el(tag,text,className){const e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=text;if(className)e.className=className;return e}
function rawButton(label,fn,className='quiet'){const b=el('button',label,className);b.type='button';b.onclick=fn;return b}
function button(label,fn,quiet=false,backup=false){return rawButton(label,()=>void run(fn,backup),quiet?'quiet':'primary')}
function locked(button,disabled=true){button.disabled=disabled;button.dataset.disabled=String(disabled);return button}
function field(placeholder){const i=el('input',null,'field');i.placeholder=placeholder;i.setAttribute('aria-label',placeholder);i.autocomplete='off';return i}
function status(message,error=false,index=frontier){messages.set(index,{message,error});const s=blocks.querySelector('.active .status');if(s&&step===index){s.textContent=message;s.classList.toggle('error',error)}}
function next(n){step=frontier=n;render()}
function controls(){return blocks.querySelector('.active .controls')}
async function run(fn,backup=false){
  if(backup?backupBusy:busy)return;if(backup)backupBusy=true;else busy=true;
  setBusy();
  try{await fn()}catch(error){const message=error.shortMessage||error.message||'Request cancelled or failed. Retry to continue.';if(backup){backupMessage=message;renderBackup()}else status(message,true);console.error(error.name||'RequestError')}
  finally{if(backup)backupBusy=false;else busy=false;setBusy()}
}
function setBusy(){for(const b of root.querySelectorAll('button:not(dialog button)'))b.disabled=b.dataset.disabled==='true'||(b.closest('.backup')?backupBusy:busy)}
function dialog(title,build){return new Promise(resolve=>{const d=el('dialog');d.append(el('h2',title));let ended=false;const close=value=>{if(ended)return;ended=true;d.close();d.remove();resolve(value)};d.addEventListener('cancel',e=>{e.preventDefault();close(null)});build(d,close);root.append(d);d.showModal()})}
async function choose(options){const picked=await dialog('Choose a wallet or account',(d,close)=>{for(const option of options)d.append(rawButton(option.name,()=>close(option)));d.append(rawButton('Cancel',()=>close(null)))});if(!picked)throw new Error('Connection cancelled.');return picked}
async function verify(hash){const {hashToEmoji}=await import('@aztec/wallet-sdk/crypto');return dialog('Compare these symbols with your wallet',(d,close)=>{d.append(el('p',hashToEmoji(hash)),rawButton('They match',()=>close(true),'primary'),rawButton('Cancel',()=>close(false)))})}
async function ensureEthereum(){
  if(!evm){evm=await connectEthereum(config,ctx,{injected:!config.local});renderBackup()}
  return evm;
}
async function connect(){
  if(!aztec)aztec=await connectAztec(config,ctx,rawRegistry,rawApp,{choose,verify,onDisconnect:()=>{aztec=null;selected=null;if(widget)next(0);else{status('Aztec wallet disconnected. Reconnect to continue.');render()}}});render();
}
async function confirmTestWallet(action){
  if(!config.local)return;
  const approved=await dialog('Test Wallet',(d,close)=>{d.append(el('p',`${action} on local test networks using test funds.`),rawButton('Confirm',()=>close(true),'primary'),rawButton('Cancel',()=>close(false)))});
  if(!approved)throw new Error('Test Wallet request cancelled.');
}
function upsert(r){record=vault.upsert(r);renderBackup();return record}
async function persist(){await vault.persist()}
function fingerprint(){return record?`${record.secretHash}:${record.state}:${record.l1Tx??''}:${record.l2Tx??''}`:''}
function downloadLink(box){const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(box,null,2)],{type:'application/json'}));a.download='noirname-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function download(){
  if(!record)return;backupTarget='download';backupMessage='Preparing encrypted recovery…';renderBackup();
  await confirmTestWallet('Sign recovery backup');
  const stamp=fingerprint(),at=titles[frontier],snapshot=structuredClone(vault.records),box=await vault.backup(snapshot);downloadLink(box);
  backupStamp={stamp,at};backupMessage='';renderBackup();
}
async function importFile(file){
  if(!file)return;backupTarget='upload';
  if(busy)throw new Error('Finish the current action before switching progress. You can still download a backup.');
  if(file.size>1024*1024)throw new Error('Choose one JSON recovery file up to 1 MB.');
  backupMessage='File selected · checking format';renderBackup();
  let box;try{box=JSON.parse(await file.text())}catch{throw new Error('This is not a valid JSON recovery file.')}
  inspectRecovery(box);
  backupMessage='File selected · connect Ethereum';renderBackup();await ensureEthereum();
  backupMessage='Ethereum connected · unlock with a signature';renderBackup();
  await confirmTestWallet('Sign to unlock recovery');
  const preview=await vault.preview(box);
  backupMessage='Decrypted · checking progress';renderBackup();
  let target=preview.imported[0];
  if(preview.imported.length>1){target=await dialog('Choose a name to resume',(d,close)=>{for(const item of preview.imported)d.append(rawButton(`${item.name} · ${item.l1Tx?'Claim':'Send'}`,()=>close(item)));d.append(rawButton('Cancel',()=>close(null)))});if(!target){backupMessage='Import cancelled. Current progress unchanged.';return renderBackup()}}
  // Scan before committing: a failed scan or cancellation cannot replace the current process.
  target=await findBridgeRecord(ctx.publicClient,config,abi,target,{onStatus:m=>{backupMessage=m;renderBackup()}});
  if(record&&record.secretHash!==target.secretHash){
    const switchTo=await dialog('Switch process?',(d,close)=>{d.append(el('p',`Current: ${record.name} · ${titles[frontier]}`),el('p',`File: ${target.name} · ${target.l1Tx?'Connect Aztec & claim':'Send'}`),rawButton('Switch process',()=>close(true),'primary'),rawButton('Keep current process',()=>close(false)))});
    if(!switchTo){backupMessage='Current process kept. Nothing was replaced.';return renderBackup()}
  }
  await vault.commit({...preview,imported:preview.imported.map(r=>r.secretHash===target.secretHash?target:r)});
  record=vault.records.find(r=>r.secretHash===target.secretHash);messageReady=false;monitor=null;messages.clear();backupMessage='Recovery loaded.';next(record.l1Tx?3:2);if(record.l1Tx)startMonitor();
}
function renderBackup(){
  if(widget||!vault)return;
  let backup=workspace.querySelector('.backup');if(!backup){backup=el('section',null,'backup');backup.setAttribute('aria-label','Recovery');workspace.append(backup)}
  backup.replaceChildren();
  const downloadModule=el('section',null,'backup-module download-module');downloadModule.setAttribute('aria-label','Download');
  downloadModule.append(el('h2','Download'),el('p','Save a recovery file to resume after a reload or interruption.','backup-copy'),el('p','Sign to encrypt; keep the signature private. No transaction.','backup-help'));
  const save=button('Save recovery file',download,false,true);locked(save,!record);save.title=record?'Download an encrypted snapshot':'Nothing to save: enter a name first.';downloadModule.append(save);
  if(backupStamp)downloadModule.append(el('p',backupStamp.stamp===fingerprint()?`Saved · ${backupStamp.at}`:`Saved · ${backupStamp.at} · outdated`,'backup-snapshot'));
  const uploadModule=el('section',null,'backup-module upload-module');uploadModule.setAttribute('aria-label','Upload');
  uploadModule.append(el('h2','Upload'),el('p','Session interrupted? Drop your saved recovery file here to continue.','backup-copy'),el('p','Sign with the original Ethereum wallet to unlock.','backup-help'));
  const file=el('input');file.type='file';file.accept='.json,application/json';file.className='hidden';file.setAttribute('aria-label','Upload recovery file');file.onchange=()=>{const selectedFile=file.files?.[0];file.value='';void run(()=>importFile(selectedFile),true)};
  const drop=rawButton('Drop recovery file or choose file',()=>file.click(),'recovery-drop');drop.setAttribute('aria-label','Choose or drop a recovery file');
  drop.ondragover=e=>{e.preventDefault();if(!backupBusy)drop.classList.add('dragover')};drop.ondragleave=()=>drop.classList.remove('dragover');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('dragover');if(backupBusy)return;backupTarget='upload';if(e.dataTransfer.files.length!==1){backupMessage='Choose one recovery file.';renderBackup();return}void run(()=>importFile(e.dataTransfer.files[0]),true)};
  uploadModule.append(drop,file);
  for(const [target,module] of [['download',downloadModule],['upload',uploadModule]]){const message=el('p',backupTarget===target?backupMessage:'','backup-status');message.setAttribute('role','status');message.setAttribute('aria-live','polite');module.append(message)}
  backup.append(downloadModule,uploadModule);setBusy();
}
function stepInfo(index){
  const copies=widget?[
    config.local?'Connect Test Wallet to read your verified names. No transaction is sent.':'Approve wallet access, choose an account and compare the connection symbols. No transaction is sent while reading your verified names.',
    '',
    'One Aztec transaction. ExampleApp checks a valid claim, not a site-specific login. Your name, Ethereum address and secret stay private. Network metadata and fees remain visible.',
    ''
  ]:[
    '',
    'Ownership is checked on Ethereum. A private secret is created in this browser.',
    'One Ethereum transaction: 0 ETH + gas. Your address, namehash and secret hash are public; your secret stays private. Namehashes can reveal guessed names. Save recovery before leaving.',
    'Connect Aztec and approve one claim transaction. Your name and secret stay private. Network metadata and fees remain visible.',
    ''
  ];
  if(!copies[index])return null;
  const info=el('p',copies[index],'step-info');
  const target=widget&&index===2?config.app:!widget&&index===2?config.portal:!widget&&index===3?config.registry:null;
  if(target){const address=el('span',`Destination: ${target.length>22?target.slice(0,10)+'…'+target.slice(-8):target}`,'destination');address.title=target;address.setAttribute('aria-label','Destination: '+target);info.append(address)}
  return info;
}
async function refreshNames(){
  status('Reading private names from your Aztec wallet…',false,1);
  names=await listVerifiedNames(aztec.registry,aztec.owner);selected=names[0]??null;
  time.textContent='';next(1);status('');
}
function startMonitor(){
  if(!record?.messageHash){if(record?.l1Tx)time.textContent='Ethereum submitted';return;}
  if(messageReady||monitor)return monitor;
  const key=record.secretHash;
  time.textContent='Ethereum mined · waiting for Aztec';
  monitor=waitForMessage(ctx.node,record,{timeout:120000,onStatus:m=>{if(record?.secretHash===key){time.textContent='Message travelling to Aztec';status(m,false,3)}}}).then(()=>{
    if(record?.secretHash!==key)return;messageReady=true;time.textContent='Ready to claim';status('Message received in Aztec · ready to claim.',false,3);
  }).catch(error=>{if(record?.secretHash===key){time.textContent='Message pending · retry later';status(error.message,false,3)}}).finally(()=>{if(record?.secretHash===key)monitor=null});return monitor;
}
async function send(){
  await ensureEthereum();
  upsert(await findBridgeRecord(ctx.publicClient,config,abi,record,{onStatus:status}));
  if(!record.l1Tx){
    await confirmTestWallet('Send Ethereum transaction');
    const {request}=await ctx.publicClient.simulateContract({address:config.portal,abi,functionName:'bridge',args:[record.namehash,record.secretHash],account:evm.account});
    const hash=await evm.writeContract(request);upsert({...record,l1Tx:hash});status(`Submitted: ${hash}`);time.textContent='Ethereum submitted';await persist();
  }
  const receipt=await ctx.publicClient.waitForTransactionReceipt({hash:record.l1Tx,timeout:120000});
  upsert(readBridgeReceipt(receipt,config,abi,record));await persist();next(3);startMonitor();
}
async function claim(){
  if(!aztec)await connect();
  upsert(await findBridgeRecord(ctx.publicClient,config,abi,record,{onStatus:status}));
  if(!record.messageHash)throw new Error('Ethereum transaction is still pending. Retry after it is mined.');
  const key=(await deriveClaimKey(Fr.fromString(record.secret),record.messageIndex,record.namehash)).toString();
  if((await listClaimKeys(aztec.registry,aztec.owner)).includes(key)){
    upsert({...record,state:'claimed',owner:aztec.owner.toString(),claimKey:key});await persist();next(4);return;
  }
  await startMonitor();if(!messageReady)throw new Error('The message is still travelling to Aztec. Retry later; no claim transaction was sent.');
  await confirmTestWallet('Send Aztec claim transaction');
  upsert(await claimName({registry:aztec.registry,owner:aztec.owner,record}));await persist();next(4);
}
function review(c){
  if(widget)c.append(el('p',step===0?`Aztec: ${aztec?.owner??'Disconnected'}`:selected?.name??'Read complete','address'));
  else c.append(el('p',step===0?`Ethereum: ${evm?.account.address??'Disconnected'}`:step===1?record?.name:step===2?`Ethereum: ${record?.l1Tx??'Not submitted'}`:`Aztec: ${record?.l2Tx??'Not claimed'}`,'address'));
  c.append(button('Resume current step',()=>{step=frontier;render()},true));
}
function render(){
  blocks.replaceChildren();
  colors.forEach((color,i)=>{
    const panel=el('section',null,`panel${i===step?' active':''}`);panel.style.setProperty('--color',color);
    if(i!==step){const toggle=rawButton('',()=>{if(!busy&&i<=frontier){step=i;render()}},'step-tab');toggle.setAttribute('aria-label',`${titles[i]}${i<frontier?' — completed':' — unavailable'}`);toggle.title=i<=frontier?titles[i]:'';locked(toggle,i>frontier);panel.append(toggle)}
    else{panel.setAttribute('aria-label',titles[i]);const inside=el('div',null,'inside');const description=el('p',descriptions[i],'description');description.hidden=!descriptions[i];inside.append(description);const info=stepInfo(i);if(info)inside.append(info);inside.append(el('div',null,'controls'),el('p',messages.get(i)?.message??'','status'));inside.lastChild.classList.toggle('error',messages.get(i)?.error??false);inside.lastChild.setAttribute('role','status');inside.lastChild.setAttribute('aria-live','polite');panel.append(inside)}blocks.append(panel);
  });
  const c=controls();links.replaceChildren();
  if(aztec)links.append(button(config.local?'Disconnect Test Wallet':'Disconnect Aztec',async()=>{await aztec.disconnect();aztec=null;if(config.local)evm=null;selected=null;if(widget)next(0);else render()},true));
  if(step<frontier){review(c);renderBackup();setBusy();return}
  if(widget)renderWidget(c);else renderApp(c);
  renderBackup();setBusy();
}
function renderWidget(c){
  if(step===0)c.append(button(config.local?'Connect Wallet':'Connect Aztec',async()=>{await connect();await refreshNames()}));
  if(step===1){
    if(!names.length){blocks.querySelector('.description').textContent='No verified names yet.';const link=el('a','Verify a name','primary add-name');link.href=registrationUrl(config,location.origin,location.href);c.append(link);return;}
    const list=el('div',null,'names');for(const r of names){const label=el('label',null,'choice'),radio=el('input');radio.type='radio';radio.name='claim';radio.checked=selected?.claimKey===r.claimKey;radio.onchange=()=>{selected=r};label.append(radio,el('span',r.name));list.append(label)}
    const add=el('a','Verify a new name','quiet add-name');add.href=registrationUrl(config,location.origin,location.href);
    c.append(list,button('Continue',()=>next(2)),add);
  }
  if(step===2){
    blocks.querySelector('.description').textContent=`Confirm your proof for ${requester.label}.`;
    c.append(el('p',selected.name,'address'));
    c.append(button('Confirm',async()=>{
      await confirmTestWallet('Send ExampleApp transaction');
      const receipt=await appTransaction({...aztec,key:selected.claimKey});widgetReceipt=receipt.txHash.toString();next(3);
    }));
  }
  if(step===3){blocks.querySelector('.description').textContent=`${selected.name} verified.`;status(widgetReceipt);time.textContent='';c.append(button('Choose another name',refreshNames));}
}
function renderApp(c){
  if(step===0)c.append(button(config.local?'Connect Wallet':'Use wallet extension',async()=>{await ensureEthereum();if(config.local)await connect();next(1)}));
  if(step===1){const input=field('yourname.eth');if(config.local){input.value='alice.eth';c.append(el('p','Test Wallet connected · local test networks','address'))}c.append(input,button('Check',async()=>{
    await ensureEthereum();const {name,namehash}=normalizedName(input.value);status('Checking ENS ownership…');const owner=await ctx.publicClient.readContract({address:config.portal,abi,functionName:'ownerOf',args:[namehash]});if(owner.toLowerCase()!==evm.account.address.toLowerCase())throw new Error('This wallet does not own this ENS registry record.');
    if(aztec&&(await listVerifiedNames(aztec.registry,aztec.owner)).some(item=>item.name===name)){
      record={name};messageReady=false;monitor=null;next(4);return;
    }
    const fresh=await newRecovery(config,name);fresh.searchFromBlock=(await ctx.publicClient.getBlockNumber()).toString();fresh.ethereumOwner=evm.account.address.toLowerCase();upsert(fresh);messageReady=false;monitor=null;next(2);
  }));}
  if(step===2){c.append(button(record?.l1Tx?'Wait for transaction':'Send',send));status(record?.l1Tx?`Submitted: ${record.l1Tx}`:record?.name??'');}
  if(step===3){c.append(button(aztec?'Claim':'Connect & claim',claim));if(aztec)c.append(el('p',config.local?'Test Wallet · '+aztec.owner.toString():aztec.owner.toString(),'address'));status(messages.get(3)?.message??`${record.messageHash?'Ethereum mined':'Ethereum submitted'}: ${record.l1Tx}`);}
  if(step===4){time.textContent='';const link=el('a','Return to site','primary');link.href=returnTo;c.append(link,button('Verify another name',()=>{record=null;selected=null;messageReady=false;monitor=null;messages.clear();next(evm?1:0)},true));status(record?.l2Tx?`Transaction: ${record.l2Tx}`:'Existing private claim found in your wallet.');}
}
try{
  const fetchJSON=async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw new Error('Deployment is not configured. Start local networks and run npm run local:setup.');return r.json()};
  [config,rawRegistry,rawApp,{abi}]=await Promise.all(['/config.json','/artifacts/registry.json','/artifacts/app.json','/artifacts/portal.json'].map(fetchJSON));
  const origin=noirnameOrigin(config,location.origin);if(!config.local&&origin!==location.origin)throw new Error('Open NoirName on its configured domain: '+origin);
  requester=requestingSite(config,location.origin,location.search);returnTo=safeReturnUrl(new URLSearchParams(location.search).get('return'),config,location.origin);ctx=clients(config);
  if(!widget)vault=new RecoveryStore({getWallet:ensureEthereum,context:{origin,chainId:config.chainId,deployment:deploymentId(config)},validate:r=>validateRecovery(config,r),storage:localStorage});
  render();
  // Real navigation: wallet notes are the only app/widget handoff. No vault, name or secret transfer.
  window.addEventListener('pageshow',e=>{if(e.persisted&&widget&&aztec)void run(refreshNames)});
  window.addEventListener('popstate',()=>location.reload());
  const changed=()=>{if(evm&&evm.account?.type!=='local')location.reload()};window.ethereum?.on?.('accountsChanged',changed);window.ethereum?.on?.('chainChanged',changed);
}catch(error){blocks.replaceChildren(el('p',error.message,'loading'))}
