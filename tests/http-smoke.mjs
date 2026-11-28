import '../scripts/host.mjs';
import {spawn} from 'node:child_process';
import {root} from '../scripts/host.mjs';
import {createAztecNodeClient} from '@aztec/aztec.js/node';
const child=spawn(process.execPath,['scripts/start.mjs'],{cwd:root,env:{...process.env,LOG_LEVEL:'error'},stdio:['ignore','pipe','pipe']});
let output='';
const ready=new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(new Error('Startup timeout\n'+output.slice(-3000))),240000);
 child.stdout.on('data',data=>{output+=data;if(output.includes('NoirName: http://localhost:5173')){clearTimeout(timer);resolve()}});
 child.stderr.on('data',data=>{output+=data});
 child.once('exit',code=>{clearTimeout(timer);reject(new Error(`Server exited ${code}\n${output.slice(-3000)}`))});
});
try{
 await ready;
 const base='http://127.0.0.1:5173';
 for(const route of ['/','/try','/try/','/app','/app/','/widget','/widget/','/embed.js','/landing/styles.css','/landing/name-painter-green.webp','/config.json','/artifacts/portal.json','/artifacts/registry.json','/src/entry.mjs']) {
  const response=await fetch(base+route,{signal:AbortSignal.timeout(60000)});
  if(!response.ok||response.headers.get('cross-origin-embedder-policy')!=='require-corp')throw new Error(`${route}: HTTP or isolation headers failed`);
  if(route==='/config.json'){const config=await response.json();if(config.chainId!==31337||!config.registry||!config.app)throw new Error('Invalid config')}
  if(route==='/try/'){const html=await response.text();if(!html.includes('data-widget="inline"')||!html.includes('/src/entry.mjs')||html.includes('data-noirname'))throw new Error('Try must load the actual inline widget');}
  if(route==='/app/'&&!(await response.text()).includes('/src/entry.mjs'))throw new Error('Full app entry missing');
  if(['/app','/try','/widget'].includes(route)&&new URL(response.url).pathname!==route+'/')throw new Error('Missing directory redirect: '+route);
  if(route==='/embed.js'&&response.headers.get('cross-origin-resource-policy')!=='cross-origin')throw new Error('Missing cross-origin embed resource header');
  if(!response.bodyUsed)await response.arrayBuffer();
  console.log('PASS HTTP',route);
 }
 const eth=await fetch(base+'/ethereum',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]})}).then(r=>r.json());
 if(eth.result!=='0x7a69')throw new Error('Ethereum proxy failed');
 console.log('PASS Ethereum proxy');
 const info=await createAztecNodeClient(base+'/aztec').getNodeInfo();
 if(info.nodeVersion!=='5.2.0'||info.l1ChainId!==31337)throw new Error('Aztec proxy failed');
 console.log('PASS Aztec proxy');
}finally{
 child.kill('SIGTERM');
 const timeout=setTimeout(()=>child.kill('SIGKILL'),20000);
 await new Promise(resolve=>child.once('exit',resolve));clearTimeout(timeout);
}
