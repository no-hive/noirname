import '../scripts/host.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {makeWalletTestConfig,localRpc} from '../config/wallet-test.mjs';
import {assertWalletTest,connectTestEthereum,sendTestEthereum,connectTestAzguard} from '../src/wallet-test.mjs';
const origin='http://localhost:5173';
const config=()=>makeWalletTestConfig({NOIRNAME_WALLET_TEST_MODE:'1',WALLET_TEST_AZTEC_ROLLUP_VERSION:'42'});
const address='0x1234567890123456789012345678901234567890';
const client=()=>({getChainId:async()=>31337,request:async({method})=>{assert.equal(method,'web3_clientVersion');return 'anvil/v1.5.1'},getBalance:async()=>10n**18n,
  waitForTransactionReceipt:async({hash})=>({status:'success',transactionHash:hash,blockNumber:1n})});
test('Wallet test is opt-in, loopback-only and cannot accept mainnet configuration',()=>{
  assert.equal(makeWalletTestConfig().enabled,false);
  assertWalletTest(config(),origin);
  assert.throws(()=>assertWalletTest({...config(),enabled:false},origin));
  assert.throws(()=>assertWalletTest(config(),'https://noirname.example'));
  assert.throws(()=>assertWalletTest({...config(),ethereum:{...config().ethereum,chainId:1}},origin));
  assert.throws(()=>assertWalletTest({...config(),aztec:{...config().aztec,chainId:1}},origin));
  for(const url of ['https://mainnet.example','http://127.0.0.1.example','http://user:secret@localhost','http://localhost/path','file:///etc/passwd'])assert.throws(()=>localRpc(url));
});
test('MetaMask adds/switches only chain 31337 and requests user account approval',async()=>{
  const calls=[];let first=true;
  const provider={request:async req=>{calls.push(req);if(req.method==='wallet_switchEthereumChain'&&first){first=false;throw {code:4902}}
    if(req.method==='eth_chainId')return '0x7a69';if(req.method==='eth_requestAccounts')return [address]}};
  assert.equal((await connectTestEthereum(config(),provider,{origin,client:client()})).address,address);
  const add=calls.find(c=>c.method==='wallet_addEthereumChain').params[0];
  assert.equal(add.chainId,'0x7a69');assert.deepEqual(add.rpcUrls,['http://127.0.0.1:8545']);
  assert.equal(calls.filter(c=>c.method==='eth_sendTransaction').length,0);
});
test('Signing happens through the provider and chain/account changes stop sending',async()=>{
  const calls=[];let chain='0x7a69',active=address;
  const hash='0x'+'1'.repeat(64);
  const provider={request:async req=>{calls.push(req);return {eth_chainId:chain,eth_accounts:[active],eth_sendTransaction:hash}[req.method]}};
  const session={address,provider};let seen;
  const receipt=await sendTestEthereum(config(),session,{origin,client:client(),onHash:hash=>{seen=hash}});
  assert.equal(receipt.status,'success');assert.equal(seen,hash);
  assert.deepEqual(calls.find(c=>c.method==='eth_sendTransaction').params[0],{from:address,to:address,chainId:'0x7a69',value:'0x0',data:'0x4e6f69724e616d65'});
  calls.length=0;chain='0x1';
  await assert.rejects(sendTestEthereum(config(),session,{origin,client:client()}),/Anvil/);
  assert.equal(calls.some(c=>c.method==='eth_sendTransaction'),false);
  calls.length=0;chain='0x7a69';active='0x'+'2'.repeat(40);
  await assert.rejects(sendTestEthereum(config(),session,{origin,client:client()}),/account changed/);
  assert.equal(calls.some(c=>c.method==='eth_sendTransaction'),false);
  await assert.rejects(sendTestEthereum(config(),session,{origin,client:{...client(),getChainId:async()=>1}}),/Anvil/);
});
test('No transaction is sent after cancellation and non-Anvil RPCs are rejected',async()=>{
  await assert.rejects(connectTestEthereum(config(),{request:async()=>{throw {code:4001}}},{origin,client:client()}),e=>e.code===4001);
  await assert.rejects(connectTestEthereum(config(),{}, {origin,client:{...client(),request:async()=>'geth/v1'}}),/Anvil/);
});
class Field{constructor(value){this.value=BigInt(value)}toBigInt(){return this.value}}
function azguardFixture({chain=31337,allow=true,omitCanGet=false}={}) {
  const calls=[],account={item:{toString:()=> '0x'+'a'.repeat(64)},alias:'Local account'};
  const wallet={getChainInfo:async()=>({chainId:new Field(chain),version:new Field(42)}),
    requestCapabilities:async manifest=>{calls.push(['capabilities',manifest]);return {granted:allow?[{type:'accounts',...(omitCanGet?{}:{canGet:true}),accounts:[account]}]:[]}},
    getAccounts:async()=>[account],sendTx:()=>{throw new Error('Aztec transactions must never be requested')}};
  const provider={type:'extension',name:'Azguard Wallet',establishSecureChannel:async()=>({verificationHash:'hash',
    confirm:async()=>{calls.push(['confirmed']);return wallet},cancel:()=>calls.push(['cancelled'])}),
    disconnect:async()=>{calls.push(['disconnect'])},onDisconnect:()=>()=>{}};
  const sdk={Fr:Field,WalletManager:{configure:options=>{calls.push(['options',options]);return {getAvailableWallets:args=>{
    calls.push(['discovery',args]);return {wallets:(async function*(){yield {name:'Other wallet',type:'extension'};yield provider})(),cancel:()=>calls.push(['discovery-cancelled'])};
  }}}}};
  return {sdk,calls};
}
test('Azguard verifies the channel and requests ONLY read-account capabilities',async()=>{
  const {sdk,calls}=azguardFixture();
  const session=await connectTestAzguard(config(),{origin,sdk,verify:async hash=>{assert.equal(hash,'hash');return true}});
  assert.equal(session.address,'0x'+'a'.repeat(64));
  assert.deepEqual(calls.find(c=>c[0]==='capabilities')[1].capabilities,[{type:'accounts',canGet:true}]);
  assert.deepEqual(Object.keys(session).sort(),['address','disconnect','walletName']);
  assert.equal(calls.find(c=>c[0]==='discovery')[1].chainInfo.chainId.toBigInt(),31337n);
  assert.ok(calls.some(c=>c[0]==='confirmed'));assert.ok(calls.some(c=>c[0]==='discovery-cancelled'));
  await session.disconnect();assert.ok(calls.some(c=>c[0]==='disconnect'));
});
test('Azguard cancellation, denied accounts and wrong/mainnet chain close the connection',async()=>{
  for(const params of [{chain:1},{allow:false},{}]){
    const {sdk,calls}=azguardFixture(params);
    await assert.rejects(connectTestAzguard(config(),{origin,sdk,verify:async()=>Object.keys(params).length>0}));
    assert.ok(calls.some(c=>c[0]==='disconnect'));assert.ok(calls.some(c=>c[0]==='discovery-cancelled'));
    if(params.chain===1)assert.equal(calls.some(c=>c[0]==='capabilities'),false);
    if(!Object.keys(params).length)assert.ok(calls.some(c=>c[0]==='cancelled'));
  }
});
test('Azguard accepts a permitted account list when the optional canGet flag is omitted',async()=>{
  const {sdk}=azguardFixture({omitCanGet:true});
  const session=await connectTestAzguard(config(),{origin,sdk,verify:async()=>true});
  assert.ok(session.address);await session.disconnect();
});
