import './host.mjs';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createAztecNodeClient} from '@aztec/aztec.js/node';
import {createPublicClient,http} from 'viem';
import {root} from './host.mjs';
import {localAccount,localWallet,deployContracts} from './deploy.mjs';
import {checkNetwork} from '../src/protocol.mjs';
const l1=`http://127.0.0.1:${process.env.L1_PORT??8545}`, l2=`http://127.0.0.1:${process.env.AZTEC_PORT??8080}`;
const node=createAztecNodeClient(l2),client=createPublicClient({transport:http(l1)});
const configPath=`${root}/public/config.json`;
if(fs.existsSync(configPath)) {
  try {
    const existing=JSON.parse(fs.readFileSync(configPath,'utf8'));
    if(existing.local){await checkNetwork(node,client,existing);const code=await client.getCode({address:existing.portal});if(code&&code!=='0x'){console.log('Local deployment already exists. Run npm run local:app.');process.exit(0)}}
  } catch {console.log('Previous configuration does not match these networks; deploying a fresh local setup.')}
}
for(const script of ['scripts/artifacts.mjs','scripts/build-l1.mjs']){const result=spawnSync(process.execPath,[script],{cwd:root,stdio:'inherit'});if(result.status!==0)process.exit(result.status??1)}
const connected=await localWallet(node);
try {
  const {config}=await deployContracts({node,l1RpcUrl:l1,wallet:connected.wallet,owner:connected.owner,account:localAccount(),local:true});
  fs.mkdirSync(`${root}/public/artifacts`,{recursive:true});
  for(const name of ['registry','app'])fs.copyFileSync(`${root}/artifacts/aztec/${name}.json`,`${root}/public/artifacts/${name}.json`);
  fs.copyFileSync(`${root}/artifacts/l1/NamePortal.json`,`${root}/public/artifacts/portal.json`);
  fs.writeFileSync(configPath,JSON.stringify(config,null,2));
  console.log('Setup complete. Test Wallet owns alice.eth. Run npm run local:app.');
} finally {await connected.wallet.stop()}
