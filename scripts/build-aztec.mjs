import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=path.resolve(import.meta.dirname,'..');
// aztec-up 5.2.0 supplies the exact nargo/Barretenberg toolchain. No global latest dependency.
for(const [tool,version] of [['aztec','5.2.0'],['nargo','1.0.0-beta.25']]) {
  const result=spawnSync(tool,['--version'],{encoding:'utf8'});
  const reported=(result.stdout??'')+(result.stderr??'');
  if(result.status!==0||!reported.includes(version))throw new Error(`Expected ${tool} ${version}. Install the pinned toolchain before rebuilding.`);
}
const result=spawnSync('aztec',['compile','--workspace'],{cwd:`${root}/2-aztec-net-contracts`,stdio:'inherit'});
if(result.error)throw new Error('Install Aztec toolchain 5.2.0 and add aztec/nargo to PATH. See app-docs/DEVELOPMENT.md.');
if(result.status!==0)process.exit(result.status??1);
for(const [source,target]of [['noirname_registry-NoirNameRegistry','registry'],['noirname_example-ExampleApp','app']])
  fs.copyFileSync(`${root}/2-aztec-net-contracts/target/${source}.json`,`${root}/artifacts/aztec/${target}.json`);
const recorded=spawnSync(process.execPath,['scripts/artifacts.mjs','--record'],{cwd:root,stdio:'inherit'});
process.exit(recorded.status??1);
