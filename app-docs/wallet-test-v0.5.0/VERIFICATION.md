# Verification — real-wallet test mode v0.5.0

Prepared 2026-10-22, Node 24 / Linux, pinned Aztec SDK 5.2.0 and Foundry 1.5.1. No public-network funds or transactions were used.

## Executed

- All **21 Node tests passed**, including the previous 14 tests and seven wallet-test cases. New cases cover flag/origin/RPC/mainnet guards; MetaMask network add/switch and account approval; provider-based send/hash/receipt; account/network changes and cancellation; Anvil client validation; Azguard encrypted-channel confirmation, accounts-only capabilities, address-only session, cancellation/cleanup and denied/mainnet accounts. Optional grant flags were tested for compatibility.
- `tests/wallet-test-smoke.mjs` passed against a **real isolated Anvil**. The same connection/send functions used by the UI were driven by an Anvil-backed EIP-1193 provider double. A test account started at zero balance, the local faucet funded it, a zero-value self transaction with NoirName test data was sent, and its actual hash, input and successful mined receipt were checked.
- That smoke test also served the opt-in config/UI, read mocked LOCAL Aztec network metadata once, and verified that no Aztec transaction RPC was called. It checked that the normal dev server returns 404 for test configuration and defines the test mode false.
- Production Solidity/Vite build passed with the test flag explicitly set to 1. The build still hard-coded it false. The generated assets were checked: no wallet-test entry module/style/config or test transaction UI was included.
- All **16 normal application HTTP/proxy checks passed** after a fresh local Ethereum/Aztec deployment. The normal inline Try widget, app and standalone widget still use the regular entry when the test flag is off.
- Aztec source/artifact integrity and JavaScript syntax checks passed. The Noir/contract transaction protocol was not changed.

Logs are in `wallet-test-v0.5.0/`. Previous reports/logs remain in the earlier release folders.

## Acceptance limits

The actual MetaMask and Azguard browser extensions were not installed/approved interactively in this workspace. The Anvil provider double does not prove MetaMask's real approval popup; SDK-shaped Azguard doubles do not prove discovery of a particular installed extension build. The implementation uses the actual EIP-1193 APIs and @aztec/wallet-sdk; complete the manual steps in `WALLET_TEST_MODE.md` using the real extensions.

Azguard must support the SDK 5.2.0 protocol and a compatible local chain 31337/rollup version. The test launcher starts no Aztec node and does not submit Aztec transactions. It cannot force an incompatible extension to support a local network, and never falls back to mainnet or an embedded wallet.

No public/funded deployment or production proof generation was performed. Historical compiler/proving limits remain in the previous release reports.

## Reproduce

```sh
npm ci --ignore-scripts
npm run test:unit
npm run test:wallet-test
npm run start:wallet-test
```

For configuration and browser acceptance, see `WALLET_TEST_MODE.md`.
