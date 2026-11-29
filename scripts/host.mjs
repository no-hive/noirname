import os from 'node:os';
import {syncBuiltinESMExports} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
// Some containers do not expose CPU information. Native worker pools still need one worker.
if (os.cpus().length === 0) {
  os.cpus = () => [{model:'container',speed:1000,times:{user:0,nice:0,sys:0,idle:0,irq:0}}];
  syncBuiltinESMExports();
}
globalThis.self ??= globalThis;
try {os.networkInterfaces()} catch {
  os.networkInterfaces=()=>({lo:[{address:'127.0.0.1',netmask:'255.0.0.0',family:'IPv4',mac:'00:00:00:00:00:00',internal:true,cidr:'127.0.0.1/8'}]});
  syncBuiltinESMExports();
}
export const root = path.resolve(import.meta.dirname, '..');
process.env.LOG_LEVEL ??= 'warn';
fs.mkdirSync(path.join(root,'.runtime/tmp'), {recursive:true});
process.env.TMPDIR ??= path.join(root,'.runtime/tmp');
process.env.RAYON_NUM_THREADS ??= '2';
process.env.HARDWARE_CONCURRENCY ??= '2';
process.env.NODE_BACKEND ??= 'js';
for (const binary of ['anvil','forge']) {
  process.env[`${binary.toUpperCase()}_BIN`] ??= path.join(root,`node_modules/.bin/${binary}`);
}
for(const file of ['forge-local.mjs','solc-local.mjs']) fs.chmodSync(path.join(root,'scripts',file),0o755);
process.env.FORGE_BIN=path.join(root,'scripts/forge-local.mjs');
process.env.FOUNDRY_SOLC=path.join(root,'scripts/solc-local.mjs');
process.env.FOUNDRY_OFFLINE='true';
