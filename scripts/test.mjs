import {spawn} from 'node:child_process';
import {root} from './host.mjs';
const arg=process.argv.indexOf('--suite'),suite=arg<0?'all':process.argv[arg+1];
if(!['all','unit','l1','ui','aztec','e2e'].includes(suite))throw new Error('Use --suite all|unit|l1|ui|aztec|e2e');
function run(args){return new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{cwd:root,stdio:'inherit',env:process.env});child.once('error',reject);child.once('exit',(code,signal)=>{if(code===0)resolve();else reject(new Error(`Check failed: ${args.join(' ')} (${signal??code})`))})})}
if(['all','unit','ui'].includes(suite))await run(['--test','tests/helpers.test.mjs','tests/name-labels.test.mjs','tests/protocol-recovery.test.mjs','tests/vault.test.mjs','tests/network.test.mjs','tests/embed.test.mjs','tests/landing-size.test.mjs','tests/wallet-test.test.mjs']);
if(['all','unit','ui'].includes(suite))await run(['--max-old-space-size=384','--experimental-vm-modules','tests/ui-flow.mjs']);
if(['all','l1'].includes(suite)){await run(['scripts/build-l1.mjs']);await run(['tests/l1.mjs'])}
if(['all','ui'].includes(suite))await run(['node_modules/vite/bin/vite.js','build']);
if(['all','e2e','aztec'].includes(suite))await run(['scripts/start.mjs','--test']);
