import {createPublicClient,createWalletClient,http,custom,defineChain} from 'viem';
import {createAztecNodeClient} from '@aztec/aztec.js/node';
import {Fr,AztecAddress,attachContracts,checkNetwork} from './protocol.mjs';

export function localOnly(config) {
  if(!config.local||config.chainId!==31337||!['localhost','127.0.0.1','[::1]'].includes(location.hostname))
    throw new Error('Local test accounts are restricted to localhost / chain 31337.');
  for(const [endpoint,path] of [[config.l1RpcUrl,'/ethereum'],[config.aztecRpcUrl,'/aztec']]) {
    const url=new URL(endpoint,location.origin);
    if(url.origin!==location.origin||url.pathname!==path||url.search||url.hash)
      throw new Error('Test Wallet requires the local RPC proxy.');
  }
}
export function clients(config) {
  const absolute=p=>new URL(p,location.origin).href;
  const chain=defineChain({id:config.chainId,name:config.local?'NoirName local':'Ethereum',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:{default:{http:[absolute(config.l1RpcUrl)]}}});
  return {chain,node:createAztecNodeClient(absolute(config.aztecRpcUrl)),publicClient:createPublicClient({chain,transport:http(absolute(config.l1RpcUrl))})};
}
export async function connectEthereum(config,ctx,{injected=false}={}) {
  await checkNetwork(ctx.node,ctx.publicClient,config);
  if(config.local&&!injected) {
    localOnly(config);
    const {mnemonicToAccount}=await import('viem/accounts');
    const account=mnemonicToAccount('test test test test test test test test test test test junk',{addressIndex:1});
    return createWalletClient({account,chain:ctx.chain,transport:http(new URL(config.l1RpcUrl,location.origin).href)});
  }
  if(!window.ethereum) throw new Error('Install an Ethereum wallet to continue.');
  const wallet=createWalletClient({chain:ctx.chain,transport:custom(window.ethereum)});
  const [account]=await wallet.requestAddresses();
  if(await wallet.getChainId()!==config.chainId) {
    try {await wallet.switchChain({id:config.chainId})} catch(error) {
      if(error.code!==4902) throw error;
      await wallet.addChain({chain:ctx.chain});await wallet.switchChain({id:config.chainId});
    }
  }
  return createWalletClient({account,chain:ctx.chain,transport:custom(window.ethereum)});
}
export async function connectAztec(config,ctx,rawRegistry,rawApp,{choose,verify,onDisconnect}={}) {
  await checkNetwork(ctx.node,ctx.publicClient,config);
  let wallet,provider,owner;
  if(config.local) {
    localOnly(config);
    const {EmbeddedWallet}=await import('@aztec/wallets/embedded');
    const {getInitialTestAccountsData}=await import('@aztec/accounts/testing');
    wallet=await EmbeddedWallet.create(ctx.node,{ephemeral:true,pxeConfig:{proverEnabled:false}});
    wallet.setMinFeePadding(30);
    const [data]=await getInitialTestAccountsData();
    owner=(await wallet.createSchnorrInitializerlessAccount(data.secret,data.salt,data.signingKey)).address;
  } else {
    const {WalletManager}=await import('@aztec/wallet-sdk/manager');
    const discovery=WalletManager.configure({extensions:{enabled:true},webWallets:{urls:config.webWalletUrls??[]}})
      .getAvailableWallets({chainInfo:{chainId:new Fr(config.chainId),version:new Fr(config.rollupVersion)},appId:'noirname',timeout:8000});
    const providers=[];
    for await(const p of discovery.wallets) providers.push(p);
    if(!providers.length) throw new Error('No compatible Aztec wallet found. Open your wallet and retry.');
    provider=await choose(providers);
    const pending=await provider.establishSecureChannel('noirname');
    if(!await verify(pending.verificationHash)) {pending.cancel();throw new Error('Connection cancelled.');}
    wallet=await pending.confirm();provider.onDisconnect(onDisconnect??(()=>location.reload()));
    const registry=AztecAddress.fromStringUnsafe(config.registry),app=AztecAddress.fromStringUnsafe(config.app);
    const scope=[{contract:registry,function:'*'},{contract:app,function:'*'}];
    await wallet.requestCapabilities({version:'1.0',metadata:{name:'NoirName',version:'0.7.0'},capabilities:[
      {type:'accounts',canGet:true,canCreateAuthWit:true},
      {type:'contracts',contracts:[registry,app],canRegister:true,canGetMetadata:true},
      {type:'simulation',transactions:{scope},utilities:{scope}},
      {type:'transaction',scope}
    ]});
    const accounts=await wallet.getAccounts();
    if(!accounts.length) throw new Error('No account access granted.');
    owner=accounts.length===1?accounts[0].item:(await choose(accounts.map(a=>({name:a.alias||a.item.toString(),item:a.item})))).item;
  }
  const chain=await wallet.getChainInfo();
  if(chain.chainId.toBigInt()!==BigInt(config.chainId)||chain.version.toBigInt()!==BigInt(config.rollupVersion)) throw new Error('Aztec wallet is on a different network.');
  const contracts=await attachContracts(wallet,ctx.node,config,rawRegistry,rawApp);
  return {wallet,owner,...contracts,disconnect:()=>provider?provider.disconnect():wallet.stop()};
}
