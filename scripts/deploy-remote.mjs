import './host.mjs';
import './artifacts.mjs';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {root} from './host.mjs';
import {getFeeJuiceBalance} from '@aztec/aztec.js/utils';
import {EmbeddedWallet} from '@aztec/wallets/embedded';
import {Fr} from '@aztec/foundation/curves/bn254';
import {deriveMasterMessageSigningSecretKey} from '@aztec/stdlib/keys';
import {privateKeyToAccount} from 'viem/accounts';
import {deployContracts} from './deploy.mjs';
import {ALPHA,preflight} from './alpha-network.mjs';
import {validateSiteOrigin} from '../src/navigation.mjs';
const required=name=>{const value=process.env[name];if(!value)throw new Error(`Set ${name}`);return value};
const siteOrigin=validateSiteOrigin(required('PUBLIC_SITE_ORIGIN'));
if(!siteOrigin.startsWith('https://'))throw new Error('Public deployment requires an HTTPS PUBLIC_SITE_ORIGIN.');
// Check both server and browser endpoints, including canonical L1 state, before reading keys.
const {node,publicClient,info,l1RpcUrl,publicL1,publicNode,chainId}=await preflight();
const account=privateKeyToAccount(required('L1_DEPLOYER_PRIVATE_KEY'));
if(await publicClient.getBalance({address:account.address})===0n)throw new Error('Fund the Ethereum deployer before deployment.');
const {ensRegistry,nameWrapper}=ALPHA;
const output=`${root}/deployments/${chainId}-${info.rollupVersion}`;
fs.mkdirSync(output,{recursive:true});
if(fs.existsSync(`${output}/progress.json`))throw new Error(`A deployment attempt already exists in ${output}. Inspect its addresses before starting a new deployment; do not redeploy blindly.`);
const wallet=await EmbeddedWallet.create(node,{ephemeral:true,pxeConfig:{proverEnabled:true}});
try {
  const secret=Fr.fromString(required('AZTEC_ACCOUNT_SECRET'));
  const salt=Fr.fromString(required('AZTEC_ACCOUNT_SALT'));
  const owner=(await wallet.createSchnorrInitializerlessAccount(secret,salt,deriveMasterMessageSigningSecretKey(secret))).address;
  console.log('Aztec deployment account:',owner.toString());
  if(await getFeeJuiceBalance(owner,node)===0n)throw new Error('Fund this Aztec account with Fee Juice before deployment.');
  if(spawnSync(process.execPath,['scripts/build-l1.mjs'],{cwd:root,stdio:'inherit'}).status!==0)throw new Error('Compilation failed');
  const {config}=await deployContracts({node,l1RpcUrl,wallet,owner,account,ensRegistry,nameWrapper,
    allowedNames:(process.env.ALLOWLIST_NAMES??'').split(',').map(s=>s.trim()).filter(Boolean),
    onProgress:progress=>fs.writeFileSync(`${output}/progress.json`,JSON.stringify({chainId,rollupVersion:info.rollupVersion,...progress},null,2))});
  // Public RPC URLs must not contain private API keys; private credentials never go into config.
  config.l1RpcUrl=publicL1;config.aztecRpcUrl=publicNode;
  config.siteOrigin=siteOrigin;
  config.allowedReturnOrigins=(process.env.ALLOWED_RETURN_ORIGINS??'').split(',').map(s=>s.trim()).filter(Boolean).map(validateSiteOrigin);
  config.webWalletUrls=(process.env.AZTEC_WEB_WALLET_URLS??'').split(',').filter(Boolean);
  fs.writeFileSync(`${output}/config.json`,JSON.stringify(config,null,2));
  fs.mkdirSync(`${root}/public/artifacts`,{recursive:true});
  fs.copyFileSync(`${output}/config.json`,`${root}/public/config.json`);
  for(const name of ['registry','app'])fs.copyFileSync(`${root}/artifacts/aztec/${name}.json`,`${root}/public/artifacts/${name}.json`);
  fs.copyFileSync(`${root}/artifacts/l1/NamePortal.json`,`${root}/public/artifacts/portal.json`);
  console.log(`Deployed. Saved public config in ${output}/config.json. Run npm run build.`);
}finally{await wallet.stop()}
