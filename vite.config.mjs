import {defineConfig} from 'vite';
import {nodePolyfills} from 'vite-plugin-node-polyfills';
import {makeWalletTestConfig} from './config/wallet-test.mjs';
function embedHeaders(server,testConfig){server.middlewares.use((req,res,next)=>{
  const [path,query]=req.url?.split('?')??[];
  if(path==='/wallet-test-config.json'){
    res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
    res.statusCode=testConfig?200:404;res.end(JSON.stringify(testConfig??{enabled:false}));return;
  }
  if(['/app','/try','/widget'].includes(path)){res.statusCode=302;res.setHeader('Location',path+'/'+(query?'?'+query:''));res.end();return}
  if(path==='/embed.js')res.setHeader('Cross-Origin-Resource-Policy','cross-origin');next();
})}
export default defineConfig(({command,mode})=>{
 const walletTest=command==='serve'&&mode!=='production'&&process.env.NOIRNAME_WALLET_TEST_MODE==='1';
 return {
  plugins:[{name:'noirname-embed-headers',configureServer:server=>embedHeaders(server,walletTest?makeWalletTestConfig(process.env):null),configurePreviewServer:server=>embedHeaders(server,null)},nodePolyfills({include:['buffer','process','path','util','events','stream'],globals:{Buffer:true,global:true,process:true}})],
  define:{'process.env.NODE_ENV':JSON.stringify(process.env.NODE_ENV??'development'),'__NOIRNAME_WALLET_TEST_MODE__':JSON.stringify(walletTest)},
  // Keep the SQLite worker URL relative to its package, not Vite's dep cache.
  resolve:{alias:{'#msgpackr':'msgpackr/index-no-eval'}},
  optimizeDeps:{include:['pino','msgpackr/index-no-eval','sha3','lodash.chunk','hash.js','json-stringify-deterministic','util','buffer'],exclude:['@aztec/bb.js','@aztec/noir-acvm_js','@aztec/noir-noirc_abi','@aztec/kv-store/sqlite-opfs']},
  // Prover assets are large; skip the informational gzip-size pass. Runtime
  // compression belongs to the static host and is unaffected by this option.
  build:{target:'esnext',reportCompressedSize:false,rollupOptions:{input:{main:'index.html',try:'try/index.html',app:'app/index.html',widget:'widget/index.html'}}},
  worker:{format:'es'},
  server:{headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'},
    proxy:{'/ethereum':{target:process.env.L1_RPC_TARGET??'http://127.0.0.1:8545',rewrite:p=>p.replace(/^\/ethereum/,'')},
      '/aztec':{target:process.env.AZTEC_RPC_TARGET??'http://127.0.0.1:8080',rewrite:p=>p.replace(/^\/aztec/,'')}}},
  preview:{headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}}
}});
