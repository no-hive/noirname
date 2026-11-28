#!/usr/bin/env node
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const args=process.argv.slice(2);
if(args.some(a=>a.startsWith('--verify')||a.startsWith('verify-'))) throw new Error('External verification is disabled for local runs.');
const platform=process.platform==='darwin'?'darwin':process.platform==='linux'?'linux':null;
const arch=process.arch==='x64'?'amd64':process.arch==='arm64'?'arm64':null;
if(!platform||!arch)throw new Error('Use Linux, macOS, or WSL2.');
const binary=require.resolve(`@foundry-rs/forge-${platform}-${arch}/bin/forge`);
// --offline also disables external signature/ABI lookups. Local RPC broadcast remains available.
const result=spawnSync(binary,[...args,'--offline'],{stdio:'inherit',env:{...process.env,FOUNDRY_OFFLINE:'true'}});
process.exit(result.status??1);
