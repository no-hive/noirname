import {createAztecNodeClient} from '@aztec/aztec.js/node';
import {createPublicClient,http,parseAbi} from 'viem';

// Official Alpha snapshot, checked 2026-10-20: https://docs.aztec.network/networks
// A protocol upgrade requires a reviewed SDK/Noir/artifact migration, not an env override.
export const ALPHA=Object.freeze({
  sdkVersion:'5.2.0',chainId:1,rollupVersion:4248422647,
  nodeUrl:'https://aztec-mainnet.drpc.org',
  registry:'0x35b22e09ee0390539439e24f06da43d83f90e298',
  rollup:'0x91ff8bbd8ebb07893010d50a48a1609e5ebd8e34',
  inbox:'0x7d4ef0676c2032bbcc09227501d34d86641ab8ca',
  ensRegistry:'0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e',
  nameWrapper:'0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401',
});
const same=(a,b)=>a?.toString().toLowerCase()===b.toLowerCase();
export function assertAlphaInfo(info) {
  if(info.nodeVersion!==ALPHA.sdkVersion||info.l1ChainId!==ALPHA.chainId||
    info.rollupVersion!==ALPHA.rollupVersion||info.realProofs!==true)
    throw new Error('Expected proving-enabled Aztec Alpha 5.2.0 / Ethereum mainnet / rollup 4248422647.');
  for(const [field,key] of [['registryAddress','registry'],['rollupAddress','rollup'],['inboxAddress','inbox']])
    if(!same(info.l1ContractAddresses?.[field],ALPHA[key]))throw new Error(`Alpha ${key} address mismatch.`);
}
export async function checkAlphaClients(node,client) {
  const [info,chainId]=await Promise.all([node.getNodeInfo(),client.getChainId()]);
  assertAlphaInfo(info);
  if(chainId!==ALPHA.chainId)throw new Error('Ethereum RPC must use mainnet (chain ID 1).');
  for(const key of ['registry','rollup','inbox','ensRegistry','nameWrapper']) {
    const code=await client.getCode({address:ALPHA[key]});
    if(!code||code==='0x')throw new Error(`No contract code at Alpha ${key}.`);
  }
  const read=(address,signature,functionName)=>client.readContract({address,abi:parseAbi([signature]),functionName});
  const [rollup,inbox,version]=await Promise.all([
    read(ALPHA.registry,'function getCanonicalRollup() view returns (address)','getCanonicalRollup'),
    read(ALPHA.rollup,'function getInbox() view returns (address)','getInbox'),
    read(ALPHA.rollup,'function getVersion() view returns (uint256)','getVersion'),
  ]);
  if(!same(rollup,ALPHA.rollup)||!same(inbox,ALPHA.inbox)||BigInt(version)!==BigInt(ALPHA.rollupVersion))
    throw new Error('Ethereum registry/rollup state differs from the pinned Alpha profile.');
  return info;
}
function endpoint(value,name) {
  if(!value)throw new Error(`Set ${name}`);
  const url=new URL(value);
  if(!['https:','http:'].includes(url.protocol))throw new Error(`${name} must use HTTP(S).`);
  return value;
}
export async function preflight(env=process.env) {
  if(Number(env.EXPECTED_L1_CHAIN_ID)!==ALPHA.chainId)throw new Error('Set EXPECTED_L1_CHAIN_ID=1 for this Alpha release.');
  const l1RpcUrl=endpoint(env.L1_RPC_URL,'L1_RPC_URL');
  const nodeUrl=endpoint(env.AZTEC_NODE_URL,'AZTEC_NODE_URL');
  const publicL1=endpoint(env.PUBLIC_L1_RPC_URL,'PUBLIC_L1_RPC_URL');
  const publicNode=endpoint(env.PUBLIC_AZTEC_NODE_URL,'PUBLIC_AZTEC_NODE_URL');
  const node=createAztecNodeClient(nodeUrl);
  const publicClient=createPublicClient({transport:http(l1RpcUrl,{timeout:20_000,retryCount:1})});
  const info=await checkAlphaClients(node,publicClient);
  if(publicL1!==l1RpcUrl||publicNode!==nodeUrl)
    await checkAlphaClients(createAztecNodeClient(publicNode),createPublicClient({transport:http(publicL1,{timeout:20_000,retryCount:1})}));
  return {node,publicClient,info,l1RpcUrl,nodeUrl,publicL1,publicNode,chainId:ALPHA.chainId};
}
