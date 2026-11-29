import './host.mjs';
import fs from 'node:fs';
import {root} from './host.mjs';
import {createAztecNodeClient} from '@aztec/aztec.js/node';
import {createPublicClient,http} from 'viem';
import {checkNetwork} from '../src/protocol.mjs';
const l1=`http://127.0.0.1:${process.env.L1_PORT??8545}`,l2=`http://127.0.0.1:${process.env.AZTEC_PORT??8080}`;
try {
  const config=JSON.parse(fs.readFileSync(`${root}/public/config.json`,'utf8'));
  if(!config.local)throw new Error('Configuration is not local.');
  const client=createPublicClient({transport:http(l1)});
  await checkNetwork(createAztecNodeClient(l2),client,config);
  const code=await client.getCode({address:config.portal});if(!code||code==='0x')throw new Error('Portal is missing; the networks may have restarted.');
  process.env.L1_RPC_TARGET=l1;process.env.AZTEC_RPC_TARGET=l2;
  const {createServer}=await import('vite');const server=await createServer({root,server:{host:'127.0.0.1',port:5173,strictPort:true}});await server.listen();
  console.log('NoirName: http://localhost:5173/app/');
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close().finally(()=>process.exit(0)));
}catch(error){console.error(`Local app cannot start: ${error.message}. Start networks and run npm run local:setup.`);process.exitCode=1}
