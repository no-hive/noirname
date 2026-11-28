import {spawnSync} from 'node:child_process';
const base=process.env.NOIRNAME_BASE_SHA,head=process.env.NOIRNAME_HEAD_SHA;
let paths=[];
if(base&&head&&/^[a-f0-9]{40}$/.test(base)&&/^[a-f0-9]{40}$/.test(head)&&!/^0+$/.test(base)){
 const diff=spawnSync('git',['diff','--name-only',base,head,'--'],{encoding:'utf8'});
 if(diff.status===0)paths=diff.stdout.trim().split('\n').filter(Boolean);
}
const all=!paths.length||paths.some(p=>/^(package.*json|scripts\/|vite.config|\.github\/)/.test(p));
const l1=paths.some(p=>/^1-ethereum-contracts\/|^tests\/l1/.test(p));
const aztec=paths.some(p=>/^2-aztec-net-contracts\/|^artifacts\/aztec\/|^src\/(protocol|claims|wallets)\.mjs|^tests\/e2e/.test(p));
const ui=paths.some(p=>/^src\/|^public\/|^widget\/|^app\/|^try\/|^index.html|^tests\/(helpers|vault|embed)/.test(p));
const suites=all?['all']:[...(l1?['l1']:[]),...(ui?['ui']:[]),...((l1||aztec)?['e2e']:[])];
for(const suite of suites){const result=spawnSync(process.execPath,['scripts/test.mjs','--suite',suite],{stdio:'inherit'});if(result.status!==0)process.exit(result.status??1)}
if(!suites.length)console.log('Documentation/reference-only change: no chain tests needed.');
