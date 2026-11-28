import './host.mjs';
import './artifacts.mjs';
import {preflight} from './alpha-network.mjs';
try {
  const {info}=await preflight();
  console.log(`PASS: Aztec ${info.nodeVersion}, Ethereum ${info.l1ChainId}, rollup ${info.rollupVersion}, real proofs enabled.`);
  console.log('PASS: private/public RPCs, canonical rollup, Inbox and ENS dependency code. No keys used or transactions sent.');
  console.log('Browser CORS, wallet compatibility and account funding still require separate checks.');
} catch(error) {
  // RPC errors may contain provider credentials: do not print URLs or raw transport errors.
  console.error('Network preflight failed. Check the four RPC endpoints and pinned Alpha profile.');
  if(!error.details&&!error.cause&&!/https?:\/\//.test(error.message))console.error(error.message);
  process.exitCode=1;
}
