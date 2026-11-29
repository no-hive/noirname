import './host.mjs';
import {startAnvil} from '@aztec/ethereum/test';
import {createLocalNetwork} from '@aztec/aztec';
import {getInitialTestAccountsData} from '@aztec/accounts/testing';
import {registerAztecNodeRpcHandlers} from '@aztec/aztec-node';
import {createNamespacedSafeJsonRpcServer,startHttpRpcServer} from '@aztec/foundation/json-rpc/server';

process.env.LOG_LEVEL ??= 'warn';
let anvil,network,rpc,timer,stopping=false;
async function stop(){if(stopping)return;stopping=true;clearInterval(timer);if(rpc)await new Promise(resolve=>rpc.close(resolve));await network?.stop();await anvil?.stop()}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>stop().finally(()=>process.exit(0)));
try {
  anvil=await startAnvil({port:Number(process.env.L1_PORT??8545)});
  const accounts=await getInitialTestAccountsData();
  network=await createLocalNetwork({l1RpcUrls:[anvil.rpcUrl],testAccounts:false,prefundAddresses:[accounts[0].address.toString()]},console.log);
  const services={};registerAztecNodeRpcHandlers(network.node,services,{}, {debug:false});
  rpc=await startHttpRpcServer(createNamespacedSafeJsonRpcServer(services,{http200OnError:false}),{port:Number(process.env.AZTEC_PORT??8080),host:'127.0.0.1'});
  let mining=false;
  timer=setInterval(async()=>{if(mining||stopping)return;mining=true;try{await network.node.mineBlock()}catch(error){console.error('Local block:',error.message)}finally{mining=false}},8000);
  console.log(`Local networks ready: Ethereum ${anvil.rpcUrl}, Aztec http://127.0.0.1:${process.env.AZTEC_PORT??8080}. Run npm run local:setup in another terminal.`);
} catch(error){console.error(error);await stop();process.exitCode=1}
