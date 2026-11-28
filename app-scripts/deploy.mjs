import fs from 'node:fs';
import {root} from './host.mjs';
import {createPublicClient,createWalletClient,http,defineChain} from 'viem';
import {namehash} from 'viem/ens';
import {mnemonicToAccount} from 'viem/accounts';
import {Contract} from '@aztec/aztec.js/contracts';
import {loadContractArtifact} from '@aztec/aztec.js/abi';
import {EthAddress} from '@aztec/foundation/eth-address';
import {EmbeddedWallet} from '@aztec/wallets/embedded';
import {getInitialTestAccountsData} from '@aztec/accounts/testing';
import {buildAllowlist} from '../src/claims.mjs';
import {Fr} from '@aztec/foundation/curves/bn254';

export const readArtifact=(layer,name)=>JSON.parse(fs.readFileSync(`${root}/artifacts/${layer}/${name}.json`,'utf8'));
export const localAccount=()=>mnemonicToAccount('test test test test test test test test test test test junk',{addressIndex:1});
export async function localWallet(node) {
  const wallet=await EmbeddedWallet.create(node,{ephemeral:true,pxeConfig:{proverEnabled:false}});
  wallet.setMinFeePadding(30);
  const [data]=await getInitialTestAccountsData();
  const owner=(await wallet.createSchnorrInitializerlessAccount(data.secret,data.salt,data.signingKey)).address;
  return {wallet,owner};
}
export async function deployContracts({node,l1RpcUrl,wallet,owner,account,local=false,ensRegistry,nameWrapper,allowedNames=[],onProgress=()=>{}}) {
  const info=await node.getNodeInfo();
  if(info.nodeVersion!=='5.2.0') throw new Error(`Expected Aztec 5.2.0, got ${info.nodeVersion}`);
  const chain=defineChain({id:info.l1ChainId,name:local?'NoirName local':'Ethereum',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:{default:{http:[l1RpcUrl]}}});
  const publicClient=createPublicClient({chain,transport:http(l1RpcUrl)});
  if(await publicClient.getChainId()!==info.l1ChainId) throw new Error('Ethereum and Aztec chain mismatch');
  if(local&&info.l1ChainId!==31337) throw new Error('Local fixtures require chain 31337');
  const evm=createWalletClient({account,chain,transport:http(l1RpcUrl)});
  async function deploy(name,args=[]) {
    const artifact=readArtifact('l1',name);
    const hash=await evm.deployContract({...artifact,args});
    const receipt=await publicClient.waitForTransactionReceipt({hash});
    if(receipt.status!=='success'||!receipt.contractAddress) throw new Error(`${name} deployment reverted`);
    return receipt.contractAddress;
  }
  async function write(address,name,functionName,args) {
    const {request}=await publicClient.simulateContract({address,abi:readArtifact('l1',name).abi,functionName,args,account});
    const receipt=await publicClient.waitForTransactionReceipt({hash:await evm.writeContract(request)});
    if(receipt.status!=='success') throw new Error(`${functionName} reverted`);
    return receipt;
  }
  if(local) {
    ensRegistry=await deploy('LocalENS'); nameWrapper=await deploy('LocalNameWrapper');
    await write(ensRegistry,'LocalENS','setOwner',[namehash('alice.eth'),account.address]);
    await write(ensRegistry,'LocalENS','setOwner',[namehash('wrapped.eth'),nameWrapper]);
    await write(nameWrapper,'LocalNameWrapper','setOwner',[BigInt(namehash('wrapped.eth')),account.address]);
  }
  if(!ensRegistry||!nameWrapper) throw new Error('ENS registry and wrapper addresses required');
  console.log('Deploying NamePortal…');
  const portal=await deploy('NamePortal',[ensRegistry,nameWrapper]);
  const portalDeploymentBlock=(await publicClient.getBlockNumber()).toString();
  onProgress({portal});
  console.log('Deploying private registry…');
  const {contract:registry}=await Contract.deploy(wallet,loadContractArtifact(readArtifact('aztec','registry')),[EthAddress.fromString(portal)]).send({from:owner});
  onProgress({portal,registry:registry.address.toString()});
  if(local)allowedNames=['alice.eth','wrapped.eth'];
  const tree=allowedNames.length?await buildAllowlist(allowedNames.map(namehash)):{root:Fr.ZERO};
  console.log('Deploying application…');
  const {contract:app}=await Contract.deploy(wallet,loadContractArtifact(readArtifact('aztec','app')),[registry.address,tree.root]).send({from:owner});
  onProgress({portal,registry:registry.address.toString(),app:app.address.toString()});
  const aztecGovernance=info.l1ContractAddresses.registryAddress.toString();
  await write(portal,'NamePortal','initialize',[aztecGovernance,registry.address.toString()]);
  const resolved=await publicClient.readContract({address:portal,abi:readArtifact('l1','NamePortal').abi,functionName:'rollup'});
  if(resolved.toLowerCase()!==info.l1ContractAddresses.rollupAddress.toString().toLowerCase()) throw new Error('Canonical rollup mismatch');
  const config={schema:2,portalDeploymentBlock,allowedReturnOrigins:[],local,sdkVersion:'5.2.0',chainId:info.l1ChainId,rollupVersion:info.rollupVersion,portal,
    registry:registry.address.toString(),app:app.address.toString(),aztecGovernance,ensRegistry,nameWrapper,
    allowedRoot:tree.root.toString(),allowedNames,
    l1RpcUrl:local?'/ethereum':l1RpcUrl,aztecRpcUrl:local?'/aztec':process.env.AZTEC_NODE_URL,
    localEthereumAccount:local?account.address:undefined};
  return {config,registry,app,evm,publicClient,write};
}
