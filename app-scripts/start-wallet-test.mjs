import './host.mjs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import {createPublicClient,http} from 'viem';
import {root} from './host.mjs';
import {makeWalletTestConfig} from '../config/wallet-test.mjs';
import {assertAnvil} from '../src/wallet-test.mjs';

export async function startWalletTest({port=Number(process.env.WALLET_TEST_PORT??5173),log=console.log}={}) {
  if(!Number.isInteger(port)||port<0||port>65535)throw new Error('Invalid WALLET_TEST_PORT.');
  process.env.NOIRNAME_WALLET_TEST_MODE='1';
  let config=makeWalletTestConfig(process.env),anvil,vite;
  const client=createPublicClient({transport:http(config.ethereum.rpcUrl,{timeout:1500,retryCount:0})});
  async function stop(){await vite?.close();await anvil?.stop()}
  try {
    let running=false;
    try {await client.getChainId();running=true}catch{}
    if(running){await assertAnvil(client);log('Reusing local Anvil; its existing state is preserved.')}
    else {
      const url=new URL(config.ethereum.rpcUrl);
      if(!['127.0.0.1','localhost'].includes(url.hostname))throw new Error('Start the configured IPv6 Anvil manually, then retry.');
      const {startAnvil}=await import('@aztec/ethereum/test');
      anvil=await startAnvil({port:Number(url.port||80),chainId:31337});
      await assertAnvil(client);
    }
    if(!process.env.WALLET_TEST_AZTEC_ROLLUP_VERSION) {
      let info;
      try {
        const response=await fetch(config.aztec.rpcUrl,{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({jsonrpc:'2.0',id:1,method:'aztec_getNodeInfo',params:[]}),signal:AbortSignal.timeout(1500)});
        info=(await response.json()).result;
      }catch{}
      if(info) {
        if(info.l1ChainId!==31337||info.nodeVersion!=='5.2.0')throw new Error('The configured Aztec RPC must be a local 5.2.0 network on chain 31337.');
        process.env.WALLET_TEST_AZTEC_ROLLUP_VERSION=String(info.rollupVersion);
        config=makeWalletTestConfig(process.env);
      }else log('No local Aztec node detected. Configure the local Azguard network and WALLET_TEST_AZTEC_ROLLUP_VERSION (fallback: 1).');
    }
    vite=await createServer({root,server:{host:'127.0.0.1',port,strictPort:true}});
    await vite.listen();
    const actualPort=vite.httpServer.address().port;
    log(`Wallet test: http://localhost:${actualPort}/try/\nMetaMask: ${config.ethereum.rpcUrl} · chain 31337\nAzguard: local chain 31337 · rollup ${config.aztec.rollupVersion} · address access only`);
    return {stop,config,client,origin:`http://127.0.0.1:${actualPort}`};
  }catch(error){await stop();throw error}
}
if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const session=await startWalletTest();
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>session.stop().finally(()=>process.exit(0)));
}
