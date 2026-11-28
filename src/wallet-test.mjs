import {createPublicClient,http,isAddress} from 'viem';
import {localRpc} from '../config/wallet-test.mjs';

export function assertWalletTest(config,pageOrigin) {
  if(config?.enabled!==true)throw new Error('Wallet test mode is disabled.');
  const page=new URL(pageOrigin);
  if(!['http:','https:'].includes(page.protocol)||!['127.0.0.1','localhost','[::1]'].includes(page.hostname))throw new Error('Wallet tests are available only on localhost.');
  if(config.ethereum?.chainId!==31337||config.aztec?.chainId!==31337)throw new Error('Only local chain 31337 is allowed in wallet tests.');
  localRpc(config.ethereum.rpcUrl);localRpc(config.aztec.rpcUrl);
  if(!Number.isSafeInteger(config.aztec.rollupVersion)||config.aztec.rollupVersion<0||config.aztec.rollupVersion>0xffffffff)throw new Error('Invalid Aztec rollup version.');
}
export function testClient(config) {
  return createPublicClient({transport:http(config.ethereum.rpcUrl,{timeout:10_000,retryCount:0})});
}
export async function assertAnvil(client) {
  const [chain,version]=await Promise.all([client.getChainId(),client.request({method:'web3_clientVersion'})]);
  if(chain!==31337||!/^anvil\b/i.test(version))throw new Error('Expected local Anvil on chain 31337.');
}
export async function discoverMetaMask(browser) {
  const found=await new Promise(resolve=>{
    const finish=provider=>{clearTimeout(timer);browser.removeEventListener('eip6963:announceProvider',announce);resolve(provider)};
    const announce=event=>{if(event.detail?.info?.rdns==='io.metamask')finish(event.detail.provider)};
    const timer=setTimeout(()=>finish(null),700);
    browser.addEventListener('eip6963:announceProvider',announce);
    browser.dispatchEvent(new Event('eip6963:requestProvider'));
  });
  const candidates=browser.ethereum?.providers??[browser.ethereum];
  const provider=found??candidates.find(p=>p?.isMetaMask&&!p.isRabby&&!p.isBraveWallet);
  if(!provider)throw new Error('Install or unlock MetaMask, then retry.');
  return provider;
}
async function walletChain(provider) {
  if(BigInt(await provider.request({method:'eth_chainId'}))!==31337n)throw new Error('Switch MetaMask to local Anvil (31337) and reconnect.');
}
export async function connectTestEthereum(config,provider,{origin=location.origin,client=testClient(config)}={}) {
  assertWalletTest(config,origin);await assertAnvil(client);
  const hex='0x7a69';
  try {await provider.request({method:'wallet_switchEthereumChain',params:[{chainId:hex}]})}
  catch(error) {
    if(Number(error.code??error.data?.originalError?.code)!==4902)throw error;
    await provider.request({method:'wallet_addEthereumChain',params:[{chainId:hex,chainName:config.ethereum.name,
      nativeCurrency:{name:'Test Ether',symbol:'ETH',decimals:18},rpcUrls:[config.ethereum.rpcUrl]}]});
    await provider.request({method:'wallet_switchEthereumChain',params:[{chainId:hex}]});
  }
  await walletChain(provider);
  const [address]=await provider.request({method:'eth_requestAccounts'});
  if(!isAddress(address))throw new Error('MetaMask did not grant an Ethereum account.');
  return {address,provider};
}
export async function sendTestEthereum(config,session,{origin=location.origin,client=testClient(config),onHash=()=>{}}={}) {
  assertWalletTest(config,origin);await assertAnvil(client);await walletChain(session.provider);
  const [active]=await session.provider.request({method:'eth_accounts'});
  if(active?.toLowerCase()!==session.address.toLowerCase())throw new Error('MetaMask account changed. Reconnect.');
  if(config.ethereum.autoFund&&await client.getBalance({address:session.address})<10n**16n)
    await client.request({method:'anvil_setBalance',params:[session.address,'0xde0b6b3a7640000']});
  // Recheck immediately before the only signing request. Never sign in Node.
  await walletChain(session.provider);
  const hash=await session.provider.request({method:'eth_sendTransaction',params:[{
    from:session.address,to:session.address,chainId:'0x7a69',value:'0x0',data:'0x4e6f69724e616d65',
  }]});
  if(!/^0x[0-9a-f]{64}$/i.test(hash))throw new Error('MetaMask returned an invalid transaction hash.');
  onHash(hash);
  return waitTestReceipt(config,hash,{origin,client});
}
export async function waitTestReceipt(config,hash,{origin=location.origin,client=testClient(config)}={}) {
  assertWalletTest(config,origin);await assertAnvil(client);
  const receipt=await client.waitForTransactionReceipt({hash,timeout:60_000});
  if(receipt.status!=='success')throw new Error('Anvil transaction reverted.');
  return receipt;
}
export async function connectTestAzguard(config,{origin=location.origin,choose,verify,onDisconnect=()=>{},sdk}={}) {
  assertWalletTest(config,origin);
  const {WalletManager,Fr}=sdk??{
    WalletManager:(await import('@aztec/wallet-sdk/manager')).WalletManager,
    Fr:(await import('@aztec/foundation/curves/bn254')).Fr,
  };
  const discovery=WalletManager.configure({extensions:{enabled:true},webWallets:{urls:[]}}).getAvailableWallets({
    chainInfo:{chainId:new Fr(config.aztec.chainId),version:new Fr(config.aztec.rollupVersion)},
    appId:'noirname-wallet-test',timeout:config.aztec.discoveryTimeoutMs,
  });
  let provider,pending,unregister;
  try {
    // Yield immediately on Azguard, rather than making the user wait for timeout.
    for await(const candidate of discovery.wallets) {
      if(candidate.type==='extension'&&/azguard/i.test(candidate.name)) {provider=candidate;break}
    }
    if(!provider)throw new Error('Azguard was not found on this local network. Open Azguard, approve discovery, and check the configured rollup version.');
    pending=await provider.establishSecureChannel('noirname-wallet-test');
    if(!await verify(pending.verificationHash))throw new Error('Azguard connection cancelled.');
    const wallet=await pending.confirm();pending=null;
    const chain=await wallet.getChainInfo();
    if(chain.chainId.toBigInt()!==31337n||chain.version.toBigInt()!==BigInt(config.aztec.rollupVersion))throw new Error('Azguard is on a different network. Use the configured local network.');
    const capabilities=await wallet.requestCapabilities({version:'1.0',metadata:{name:'NoirName wallet test',version:'0.6.0'},
      capabilities:[{type:'accounts',canGet:true}]});
    const access=capabilities.granted?.find(c=>c.type==='accounts');
    if(!access||access.canGet===false||!access.accounts?.length)throw new Error('Azguard account access was not granted.');
    const accounts=await wallet.getAccounts();
    const allowed=new Set(access.accounts.map(a=>a.item.toString()));
    const available=accounts.filter(a=>allowed.has(a.item.toString()));
    if(!available.length)throw new Error('Azguard returned no permitted account.');
    const selected=available.length===1?available[0]:await choose(available.map(a=>({name:a.alias||a.item.toString(),item:a.item})));
    if(!selected)throw new Error('Account selection cancelled.');
    unregister=provider.onDisconnect(onDisconnect);
    // Intentionally expose no Wallet handle, sendTx, or authorization methods.
    return {address:selected.item.toString(),walletName:provider.name,
      disconnect:async()=>{unregister?.();await provider.disconnect()}};
  } catch(error) {
    pending?.cancel();unregister?.();await provider?.disconnect().catch(()=>{});throw error;
  } finally {discovery.cancel()}
}
