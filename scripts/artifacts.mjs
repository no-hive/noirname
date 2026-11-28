import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=path.resolve(import.meta.dirname,'..');
function list(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.name==='target'?[]:e.isDirectory()?list(path.join(dir,e.name)):[path.join(dir,e.name)])}
function manifest(){const files=[...list(`${root}/2-aztec-net-contracts`),`${root}/artifacts/aztec/registry.json`,`${root}/artifacts/aztec/app.json`];return Object.fromEntries(files.sort().map(file=>[path.relative(root,file),createHash('sha256').update(fs.readFileSync(file)).digest('hex')]))}
const target=`${root}/artifacts/aztec/manifest.json`;
if(process.argv.includes('--record'))fs.writeFileSync(target,JSON.stringify({aztec:'5.2.0',noir:'1.0.0-beta.25',sha256:manifest()},null,2));
else {
  const expected=JSON.parse(fs.readFileSync(target,'utf8')).sha256,actual=manifest();
  if(JSON.stringify(expected)!==JSON.stringify(actual))throw new Error('Aztec source or artifacts changed. Rebuild with npm run build:aztec before starting.');
}
