import './host.mjs';
import fs from 'node:fs';
import {root} from './host.mjs';
import {spawnSync} from 'node:child_process';
process.env.LOG_LEVEL ??= 'warn';
if(process.env.NOIRNAME_WALLET_TEST_MODE==='1') {
  const session=await (await import('./start-wallet-test.mjs')).startWalletTest();
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>session.stop().finally(()=>process.exit(0)));
  await new Promise(()=>{});
}
const test=process.argv.includes('--test');
const integrity=spawnSync(process.execPath,['scripts/artifacts.mjs'],{cwd:root,stdio:'inherit'});
if(integrity.status!==0)process.exit(integrity.status??1);
const build=spawnSync(process.execPath,['scripts/build-l1.mjs'],{cwd:root,stdio:'inherit'});
if(build.status!==0) process.exit(build.status??1);
const {startAnvil}=await import('@aztec/ethereum/test');
const {createLocalNetwork}=await import('@aztec/aztec');
const {getInitialTestAccountsData}=await import('@aztec/accounts/testing');
const {localAccount,localWallet,deployContracts}=await import('./deploy.mjs');
let anvil,network,wallet,vite,timer,rpc;
let stopping=false;
async function stop() {
  if(stopping)return; stopping=true;clearInterval(timer);
  await vite?.close();
  if(rpc) await new Promise(resolve=>rpc.close(resolve));
  await wallet?.stop();
  await network?.stop();
  await anvil?.stop();
}
process.on('SIGINT',()=>stop().finally(()=>process.exit(0)));
process.on('SIGTERM',()=>stop().finally(()=>process.exit(0)));
try {
  console.log('Starting isolated Ethereum + Aztec 5.2.0 (local development, no real funds)…');
  anvil=await startAnvil({port:test?0:Number(process.env.L1_PORT??8545)});
  const accounts=await getInitialTestAccountsData();
  network=await createLocalNetwork({l1RpcUrls:[anvil.rpcUrl],testAccounts:false,
    prefundAddresses:accounts.map(a=>a.address.toString())},console.log);
  const connected=await localWallet(network.node);wallet=connected.wallet;
  const deployed=await deployContracts({node:network.node,l1RpcUrl:anvil.rpcUrl,wallet,owner:connected.owner,account:localAccount(),local:true});
  if(test) {
    const {runE2E}=await import('../tests/e2e.mjs');
    await runE2E({...deployed,node:network.node,wallet,owner:connected.owner,l1RpcUrl:anvil.rpcUrl});
    await stop();process.exit(0);
  }
  fs.mkdirSync(`${root}/public/artifacts`,{recursive:true});
  for(const name of ['registry','app']) fs.copyFileSync(`${root}/artifacts/aztec/${name}.json`,`${root}/public/artifacts/${name}.json`);
  fs.copyFileSync(`${root}/artifacts/l1/NamePortal.json`,`${root}/public/artifacts/portal.json`);
  fs.writeFileSync(`${root}/public/config.json`,JSON.stringify(deployed.config,null,2));
  const {registerAztecNodeRpcHandlers}=await import('@aztec/aztec-node');
  const {createNamespacedSafeJsonRpcServer,startHttpRpcServer}=await import('@aztec/foundation/json-rpc/server');
  const services={};registerAztecNodeRpcHandlers(network.node,services,{}, {debug:false});
  rpc=await startHttpRpcServer(createNamespacedSafeJsonRpcServer(services,{http200OnError:false}),{port:Number(process.env.AZTEC_PORT??8080),host:'127.0.0.1'});
  // An idle local network needs blocks to ingest pending L1 messages. Queue is owned by autominer.
  let mining=false;
  timer=setInterval(async()=>{
    if(mining||stopping)return;mining=true;
    try{await network.node.mineBlock()}catch(error){console.error('Local block:',error.message)}finally{mining=false}
  },8000);
  process.env.L1_RPC_TARGET=anvil.rpcUrl;
  process.env.AZTEC_RPC_TARGET=`http://127.0.0.1:${process.env.AZTEC_PORT??8080}`;
  const {createServer}=await import('vite');
  vite=await createServer({root,server:{host:'127.0.0.1',port:5173,strictPort:true}});
  await vite.listen();
  console.log('\nNoirName: http://localhost:5173\nTry: http://localhost:5173/try/\nApp: http://localhost:5173/app/\nWidget: http://localhost:5173/widget/\nLocal names: alice.eth, wrapped.eth\nCtrl+C stops both chains. A new start creates a fresh deployment.');
} catch(error) {
  console.error(error);await stop();process.exit(1);
}
