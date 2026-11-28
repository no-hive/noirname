#!/usr/bin/env node
// Local solc-js adapter for Foundry: no compiler download or external verification.
import fs from 'node:fs';
import path from 'node:path';
import solc from 'solc';
if(process.argv.includes('--version')) {
  console.log(`solc, the solidity compiler commandline interface\nVersion: ${solc.version()}`);
} else if(process.argv.includes('--standard-json')) {
  const input=fs.readFileSync(0,'utf8');
  const output=solc.compile(input,{import:name=>{
    try{return {contents:fs.readFileSync(path.resolve(name),'utf8')}}catch{return {error:`Missing local source ${name}`}}
  }});
  fs.writeFileSync(1,output);
} else {throw new Error('Only --version and --standard-json are supported')}
