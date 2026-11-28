export function localRpc(value) {
  const url=new URL(value);
  if(url.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)
    throw new Error('Wallet tests require a plain HTTP loopback RPC URL.');
  return url.origin;
}
export function makeWalletTestConfig(env={}) {
  const rollupVersion=Number(env.WALLET_TEST_AZTEC_ROLLUP_VERSION?.trim()||1);
  if(!Number.isSafeInteger(rollupVersion)||rollupVersion<0||rollupVersion>0xffffffff)throw new Error('Invalid local Aztec rollup version.');
  return {
    enabled:env.NOIRNAME_WALLET_TEST_MODE==='1',
    ethereum:{chainId:31337,name:'NoirName Anvil',rpcUrl:localRpc(env.WALLET_TEST_ETHEREUM_RPC_URL??'http://127.0.0.1:8545'),
      autoFund:env.WALLET_TEST_AUTO_FUND!=='0'},
    aztec:{chainId:31337,rollupVersion,rpcUrl:localRpc(env.WALLET_TEST_AZTEC_RPC_URL??'http://127.0.0.1:8080'),
      discoveryTimeoutMs:30_000},
  };
}
