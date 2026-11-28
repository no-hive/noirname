import '../scripts/host.mjs';
import assert from 'node:assert/strict';
import {createServer as httpServer} from 'node:http';
import {startAnvil} from '@aztec/ethereum/test';
import {startWalletTest} from '../scripts/start-wallet-test.mjs';
import {connectTestEthereum,sendTestEthereum} from '../src/wallet-test.mjs';
import {createServer as viteServer} from 'vite';
import {root} from '../scripts/host.mjs';

let anvil,session,normal,infoServer;const aztecMethods=[];
try {
  anvil=await startAnvil({port:0});
  infoServer=httpServer((req,res)=>{let body='';req.on('data',chunk=>{body+=chunk});req.on('end',()=>{
    const rpc=JSON.parse(body);aztecMethods.push(rpc.method);
    res.setHeader('Content-Type','application/json');res.end(JSON.stringify({jsonrpc:'2.0',id:rpc.id,result:{nodeVersion:'5.2.0',l1ChainId:31337,rollupVersion:42}}));
  })});
  await new Promise(resolve=>infoServer.listen(0,'127.0.0.1',resolve));
  process.env.WALLET_TEST_ETHEREUM_RPC_URL=anvil.rpcUrl;
  process.env.WALLET_TEST_AZTEC_RPC_URL=`http://127.0.0.1:${infoServer.address().port}`;
  delete process.env.WALLET_TEST_AZTEC_ROLLUP_VERSION;
  session=await startWalletTest({port:0,log:()=>{}});
  assert.equal(session.config.aztec.rollupVersion,42);
  const response=await fetch(session.origin+'/wallet-test-config.json');
  assert.equal(response.status,200);assert.equal((await response.json()).enabled,true);
  const html=await fetch(session.origin+'/try/').then(r=>r.text());assert.ok(html.includes('/src/entry.mjs'));
  const entry=await fetch(session.origin+'/src/entry.mjs').then(r=>r.text());assert.ok(entry.includes('/src/wallet-test-ui.mjs'));
  const envModule=await fetch(session.origin+'/@vite/env').then(r=>r.text());assert.match(envModule,/"__NOIRNAME_WALLET_TEST_MODE__":\s*true/);
  const ui=await fetch(session.origin+'/src/wallet-test-ui.mjs').then(r=>r.text());assert.ok(ui.includes('Connect MetaMask')&&ui.includes('Connect Azguard'));
  const addresses=await session.client.request({method:'eth_accounts'});let requests=0,seenHash;
  await session.client.request({method:'anvil_setBalance',params:[addresses[0],'0x0']});
  // Anvil-backed provider drives the real transaction path; browser approval
  // itself must be acceptance-tested with actual MetaMask, not this harness.
  const provider={request:async({method,params})=>{
    if(method==='wallet_switchEthereumChain')return null;
    if(method==='eth_requestAccounts'||method==='eth_accounts')return [addresses[0]];
    if(method==='eth_sendTransaction')requests++;
    return session.client.request({method,params});
  }};
  const connected=await connectTestEthereum(session.config,provider,{origin:session.origin,client:session.client});
  const receipt=await sendTestEthereum(session.config,connected,{origin:session.origin,client:session.client,onHash:hash=>{seenHash=hash}});
  assert.equal(receipt.status,'success');assert.equal(receipt.transactionHash,seenHash);assert.equal(requests,1);
  const tx=await session.client.getTransaction({hash:seenHash});assert.equal(tx.input,'0x4e6f69724e616d65');assert.equal(tx.value,0n);assert.equal(tx.to,tx.from);
  assert.deepEqual(aztecMethods,['aztec_getNodeInfo']);
  console.log('PASS: test UI/config, local Aztec metadata-only probe, real Anvil transaction/hash/mined receipt; no Aztec transactions.');
  await session.stop();session=null;
  delete process.env.NOIRNAME_WALLET_TEST_MODE;
  normal=await viteServer({root,server:{host:'127.0.0.1',port:0,strictPort:true}});await normal.listen();
  const base=`http://127.0.0.1:${normal.httpServer.address().port}`;
  assert.equal((await fetch(base+'/wallet-test-config.json')).status,404);
  const normalEnv=await fetch(base+'/@vite/env').then(r=>r.text());assert.match(normalEnv,/"__NOIRNAME_WALLET_TEST_MODE__":\s*false/);
  console.log('PASS: normal development mode has no test configuration and selects the regular app.');
}finally{
  await session?.stop();await normal?.close();await anvil?.stop();
  if(infoServer)await new Promise(resolve=>infoServer.close(resolve));
}
