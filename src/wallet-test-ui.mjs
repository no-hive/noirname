import './style.css';
import './wallet-test.css';
import {assertWalletTest,discoverMetaMask,connectTestEthereum,sendTestEthereum,waitTestReceipt,connectTestAzguard} from './wallet-test.mjs';
if(!__NOIRNAME_WALLET_TEST_MODE__)throw new Error('Wallet test mode is disabled.');
const root=document.querySelector('#app');root.classList.add('noirname-runtime','inline-widget');
root.innerHTML=`<section class="wallet-test-shell">
  <p class="test-mode-label">Wallet test · local only</p>
  <div class="wallet-test-grid">
    <section class="wallet-test-card" style="--color:#627eea">
      <h2>Ethereum · Anvil</h2><p id="eth-network" class="address"></p>
      <output id="eth-address" class="address" aria-label="Ethereum address">Not connected</output>
      <div class="controls"><button id="eth-connect" class="primary">Connect MetaMask</button><button id="eth-send" class="primary" disabled>Send test transaction</button></div>
      <output id="eth-hash" class="address" aria-label="Transaction hash"></output>
      <p id="eth-status" class="status" role="status" aria-live="polite"></p>
    </section>
    <section class="wallet-test-card" style="--color:#d4ff28">
      <h2>Aztec · Azguard</h2><p id="aztec-network" class="address"></p>
      <output id="aztec-address" class="address" aria-label="Aztec address">Not connected</output>
      <div class="controls"><button id="aztec-connect" class="primary">Connect Azguard</button><button id="aztec-disconnect" class="quiet" disabled>Disconnect</button></div>
      <p id="aztec-status" class="status" role="status" aria-live="polite">Address access only.</p>
    </section>
  </div>
</section>`;
const $=id=>root.querySelector('#'+id);
let config,ethereum,azguard,pendingHash,ethBusy=false,aztecBusy=false,removeEthereumListeners;
function message(id,text,error=false){$(id).textContent=text;$(id).classList.toggle('error',error)}
function update(){
  $('eth-connect').disabled=!config||ethBusy;$('eth-send').disabled=!ethereum||ethBusy;
  $('eth-send').textContent=pendingHash?'Check transaction status':'Send test transaction';
  $('aztec-connect').disabled=!config||aztecBusy||!!azguard;$('aztec-disconnect').disabled=aztecBusy||!azguard;
}
async function action(kind,fn){if(kind==='eth'?ethBusy:aztecBusy)return;if(kind==='eth')ethBusy=true;else aztecBusy=true;update();try{await fn()}catch(error){
  const text=Number(error.code)===4001?'Request cancelled in wallet.':error.shortMessage||error.message||'Connection failed.';
  message(kind==='eth'?'eth-status':'aztec-status',text,true);
}finally{if(kind==='eth')ethBusy=false;else aztecBusy=false;update()}}
function dialog(title,options){return new Promise(resolve=>{
  const modal=document.createElement('dialog'),heading=document.createElement('p');heading.textContent=title;modal.append(heading);
  const finish=value=>{modal.close();modal.remove();resolve(value)};
  for(const item of options){const button=document.createElement('button');button.textContent=item.name;button.onclick=()=>finish(item.value);modal.append(button)}
  modal.addEventListener('cancel',event=>{event.preventDefault();finish(null)});root.append(modal);modal.showModal();
})}
$('eth-connect').onclick=()=>action('eth',async()=>{
  removeEthereumListeners?.();ethereum=null;pendingHash=null;$('eth-address').textContent='Not connected';$('eth-hash').textContent='';
  message('eth-status','Approve the Anvil connection in MetaMask.');
  const provider=await discoverMetaMask(window);
  ethereum=await connectTestEthereum(config,provider);
  const changed=()=>{ethereum=null;message('eth-address','Not connected');message('eth-status','Wallet account or network changed. Reconnect MetaMask.');update()};
  provider.on?.('accountsChanged',changed);provider.on?.('chainChanged',changed);provider.on?.('disconnect',changed);
  removeEthereumListeners=()=>{for(const event of ['accountsChanged','chainChanged','disconnect'])provider.removeListener?.(event,changed)};
  $('eth-address').textContent=ethereum.address;message('eth-status','Connected to Anvil · chain 31337.');
});
$('eth-send').onclick=()=>action('eth',async()=>{
  message('eth-status',pendingHash?'Checking Anvil receipt…':'Confirm the local transaction in MetaMask.');
  const receipt=pendingHash?await waitTestReceipt(config,pendingHash):await sendTestEthereum(config,ethereum,{onHash:hash=>{
    pendingHash=hash;$('eth-hash').textContent=hash;message('eth-status','Pending in Anvil…');
  }});
  pendingHash=null;message('eth-status',`Mined · block ${receipt.blockNumber} · success`);
});
$('aztec-connect').onclick=()=>action('aztec',async()=>{
  message('aztec-status','Open Azguard and approve discovery for this local network.');
  azguard=await connectTestAzguard(config,{
    choose:async options=>{const value=await dialog('Choose an Azguard account',options.map(option=>({name:option.name,value:option})));if(!value)throw new Error('Connection cancelled.');return value},
    verify:async hash=>{const {hashToEmoji}=await import('@aztec/wallet-sdk/crypto');return await dialog('Match these symbols in Azguard: '+hashToEmoji(hash),[{name:'They match',value:true},{name:'Cancel',value:false}])===true},
    onDisconnect:()=>{azguard=null;$('aztec-address').textContent='Not connected';message('aztec-status','Azguard disconnected.');update()},
  });
  $('aztec-address').textContent=azguard.address;message('aztec-status','Azguard connected · address access granted.');
});
$('aztec-disconnect').onclick=()=>action('aztec',async()=>{const session=azguard;azguard=null;await session?.disconnect();$('aztec-address').textContent='Not connected';message('aztec-status','Azguard disconnected.')});
window.addEventListener('pagehide',()=>{removeEthereumListeners?.();void azguard?.disconnect()});
try {
  const response=await fetch('/wallet-test-config.json',{cache:'no-store'});
  if(!response.ok)throw new Error('Wallet test mode is disabled on this server.');
  const value=await response.json();assertWalletTest(value,location.origin);config=value;
  $('eth-network').textContent=`${config.ethereum.rpcUrl} · ${config.ethereum.chainId}`;
  $('aztec-network').textContent=`Local chain ${config.aztec.chainId} · rollup ${config.aztec.rollupVersion}`;
}catch(error){config=null;message('eth-status',error.message,true);message('aztec-status',error.message,true)}
update();
