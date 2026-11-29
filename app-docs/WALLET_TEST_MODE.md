> Historical reference: the maintained technical documentation is in `5-mintlify-docs/`. This document may describe an earlier version or deployment.

# Real-wallet test mode — v0.5.0

## Start

Requirements: Node 24, Linux/macOS/WSL2, the MetaMask and a compatible Azguard extension. This feature does not need deployment keys, an ENS name, a public RPC, mainnet funds, or the NoirName contracts.

```sh
npm ci --ignore-scripts
npm run start:wallet-test
```

Open http://localhost:5173/try/. The wallet test interface is inline in the landing, replacing the normal verification widget only for this opt-in server. `/app/` and `/widget/` show the same test view while the flag is enabled. There is no Aztec Send/Claim button in this view.

The command explicitly sets `NOIRNAME_WALLET_TEST_MODE=1`, starts Anvil on loopback, and launches Vite. It reuses a running Anvil after checking chain 31337 and the Anvil client version, preserving its state. Ctrl+C stops only the processes owned by this command. No Aztec node, protocol contracts or NoirName contracts are started/deployed by the wallet test launcher. The normal `npm start` keeps its existing full-stack behavior; if called with the explicit test flag, it delegates to the isolated wallet-test launcher before deploying anything.

## Configuration

Optionally copy `.env.wallet-test.example` to `.env.wallet-test`. This file is separate from the `.env` used for public deployment.

| Setting | Default | Meaning |
| --- | --- | --- |
| `WALLET_TEST_PORT` | `5173` | Web port; use `5174` if the normal app already occupies 5173 |
| `WALLET_TEST_ETHEREUM_RPC_URL` | `http://127.0.0.1:8545` | Local Anvil RPC |
| `WALLET_TEST_AUTO_FUND` | `1` | Set `0` to disable local gas funding |
| `WALLET_TEST_AZTEC_RPC_URL` | `http://127.0.0.1:8080` | Optional local 5.2.0 Aztec node, used only to read network/version at startup |
| `WALLET_TEST_AZTEC_ROLLUP_VERSION` | auto-detected, otherwise `1` | Must match the local network selected in Azguard |

Both chain IDs are fixed to **31337**. RPC URLs must be HTTP loopback addresses, with no credentials or paths. Public/mainnet URLs and public page origins are refused. The application does not use `AZTEC_NODE_URL`, `L1_RPC_URL` or the mainnet deployment configuration in this mode.

## MetaMask acceptance

1. Unlock MetaMask and open Try in that same browser. A fresh test account is sufficient; no private key needs to be pasted into NoirName.
2. Click **Connect MetaMask**. Approve adding/switching to `NoirName Anvil`, RPC `http://127.0.0.1:8545`, chain ID `31337` (`0x7a69`), and approve sharing an account. The selected address and connection status appear.
3. Click **Send test transaction**. If enabled, the local faucet uses `anvil_setBalance` to give that address 1 local test ETH when its balance is below 0.01 ETH. This affects only Anvil state and requires no account import.
4. Review and confirm in MetaMask. The transaction sends **0 ETH to the same address**, with NoirName test data. MetaMask signs it; the app never signs with an embedded/private Node key in this mode. Local gas is charged in Anvil.
5. The UI first shows the transaction hash and Pending, then Mined/block number/success after a real Anvil receipt. If receipt waiting times out, the hash remains visible and the button checks the existing transaction instead of blindly submitting another one.
6. Reject a request in MetaMask: the UI shows cancellation and allows retry. Change accounts or networks after connection: the test send is disabled until reconnecting. Chain/account and Anvil checks run again immediately before submission.

If Anvil has been restarted and MetaMask reports stale nonce/activity, clear that test account's activity for the local network using MetaMask's normal settings. If you configured a non-default Anvil URL, make sure MetaMask's existing chain-31337 network entry points to that URL.

## Azguard acceptance

1. Use an Azguard build supporting the standardized `@aztec/wallet-sdk` 5.2.0 connection flow and a local network whose L1 chain is 31337. Configure/select that local network in the extension. Do not select a public network or mainnet.
2. Start a compatible local Aztec node separately if desired. The wallet test launcher only calls `aztec_getNodeInfo` on the configured loopback URL to learn its rollup version; it sends no Aztec transaction. If no node is reachable, set `WALLET_TEST_AZTEC_ROLLUP_VERSION` explicitly to the version of your local Azguard network. The fallback `1` is a configuration default, not a statement that every local network uses version 1.
3. Click **Connect Azguard** and open the extension. Approve discovery/connection for the current localhost origin within 30 seconds. The SDK cannot silently bypass the extension's approval.
4. Compare the symbols shown in the page with Azguard, then confirm that they match. Approve **account address access only**; if several addresses were granted, select one. The UI shows the address and Connected status.
5. Click Disconnect to close the channel. Rejecting channel verification, denying account access, a wrong network, or extension disconnection resets the connection cleanly.

The connection requests only `{type:'accounts', canGet:true}`. It does not request auth witnesses, contract registration, simulation, transaction, signing, or sendTx capabilities. The helper returns address/name/disconnect, not a wallet object usable for transactions.

If Azguard does not support local networks in the installed build, or does not implement this SDK protocol version, connection cannot be forced from the dApp. The UI reports missing/incompatible discovery; it never falls back to a public network or an embedded mock wallet. Install/configure a compatible extension/local network before the manual test.

## Production boundary

`src/entry.mjs` selects the test module only with the dev-server flag. Vite hard-codes the flag false for **every production build**, even if `NOIRNAME_WALLET_TEST_MODE=1` is present in the build environment. Rollup removes the test UI, its stylesheet and logic. Test configuration is a dev-only, no-store endpoint; it is not a file in `public/`, and is 404 in normal mode or preview. The standard public build retains the existing main application and its mainnet deployment process.

Serve only `dist/` for production, as before. No runtime URL/query parameter can enable the test view in that build.

## Automated checks and limits

```sh
npm run test:unit
npm run test:wallet-test
```

The wallet smoke test starts a real isolated Anvil, drives the same connection/send/receipt functions using an Anvil-backed EIP-1193 test provider, and checks the mined transaction/hash/input and local faucet. It serves mocked local Aztec metadata only to check the startup network probe; no Aztec chain or transaction is used. Azguard tests use protocol-shaped SDK/provider doubles to verify user confirmation, accounts-only permissions, cancellation, cleanup and mainnet rejection.

These are not actual MetaMask/Azguard extension approvals. This workspace has not completed manual extension acceptance. Perform the browser steps above with the actual installed extensions. Production bundle exclusion was also checked with the test flag explicitly set during build.

Primary API references checked 2026-10-22:

- https://docs.aztec.network/developers/docs/tutorials/js_tutorials/webapp/wallet-sdk/dapp-integration
- https://docs.metamask.io/wallet/how-to/manage-networks/add-network/
- The installed `@aztec/wallet-sdk@5.2.0` provider/discovery types and `@aztec/aztec.js@5.2.0` account-capability types.
