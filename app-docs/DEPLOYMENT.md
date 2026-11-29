> Historical reference: the maintained technical documentation is in `5-mintlify-docs/`. This document may describe an earlier version or deployment.

# Deployment

## Local, tested path

Run `npm ci --ignore-scripts` and `npm start`. The process binds to loopback: Ethereum 8545, Aztec RPC 8080, app 5173. Close another process using these ports first. `L1_PORT` and `AZTEC_PORT` can change the first two. Vite proxies `/ethereum` and `/aztec`, and supplies COOP/COEP headers needed by browser WASM.

The startup deployer uses Ethereum dev account index 1, separately from Aztec's sequencer account index 0, avoiding nonce races. Both are public test accounts. The Aztec local wallet is a genesis-funded initializerless Schnorr account. All local chain state is disposable. The generated `public/config.json` binds a recovery record to the chain, portal, registry and rollup version.

Foundry 1.5.1 is pinned. The local wrapper forces `--offline`, rejects verification flags and uses the bundled Solidity 0.8.30 compiler through a local adapter. It does not publish source code to Sourcify/Etherscan. Ethereum local RPC broadcast remains enabled. If your shell has an unrelated `NETWORK` environment variable, unset it for this process (`env -u NETWORK npm start` on Linux/macOS); Aztec treats this variable as a network selection.

## Ethereum mainnet + Aztec Alpha 5.2.0

Release 0.4.1 targets Alpha, not the newer Testnet protocol. The SDK, aztec-nr sources, compiled artifacts and local network are pinned together to 5.2.0. The profile in `scripts/alpha-network.mjs` uses this official snapshot, checked 2026-10-20: https://docs.aztec.network/networks

| Setting | Value |
| --- | --- |
| Node / SDK | 5.2.0 |
| Ethereum chain ID | 1 |
| Rollup version | 4248422647 |
| Aztec RPC | https://aztec-mainnet.drpc.org |
| Governance registry | `0x35b22e09ee0390539439e24f06da43d83f90e298` |
| Rollup | `0x91ff8bbd8ebb07893010d50a48a1609e5ebd8e34` |
| Inbox | `0x7d4ef0676c2032bbcc09227501d34d86641ab8ca` |
| ENS registry | `0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e` |
| ENS NameWrapper | `0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401` |

A protocol or canonical rollup upgrade makes preflight fail deliberately. Do not bypass it by changing only the SDK number or an address; migrate, rebuild and retest the complete integration.

### 1. Install and check endpoints without keys

Use Node.js 24 on Linux/macOS (WSL2 on Windows).

```sh
npm ci --ignore-scripts
cp .env.example .env
```

Set `PUBLIC_SITE_ORIGIN` to the HTTPS origin hosting this entire project, for example `https://your-noirname-domain.example`, without any path. This is the canonical NoirName origin for /app and widget returns; it is never an embedding website.

Set `L1_RPC_URL` to your Ethereum mainnet endpoint. Set `PUBLIC_L1_RPC_URL` to a browser-accessible Ethereum mainnet endpoint. The Aztec URLs and chain ID are already filled in. Private RPC URLs may contain server credentials; public URLs are published to every visitor and must not contain private credentials. Do not commit `.env`.

```sh
npm run check:network
```

This is read-only and needs no private keys. It checks SDK/node version, real proofs, Ethereum chain, pinned registry/rollup/Inbox addresses, code at every dependency, and the canonical rollup, Inbox and version returned by Ethereum contracts. It repeats those checks for different public URLs. This is a server-side connectivity test; verify browser CORS separately from your production origin.

### 2. Fund deployment accounts

Set `L1_DEPLOYER_PRIVATE_KEY` for an Ethereum mainnet account holding enough ETH for contract deployment and initialization. Use a dedicated deployment account.

Set `AZTEC_ACCOUNT_SECRET` and `AZTEC_ACCOUNT_SALT` to the hex field values for an **initializerless Schnorr account on Alpha, created with SDK 5.2.0**. The script derives its signing key with `deriveMasterMessageSigningSecretKey`. These values must correspond to the account you fund; an arbitrary exported browser-wallet key is not necessarily compatible.

`npm run deploy` prints the derived Aztec account address before any deployment transactions. If its Fee Juice balance is zero, it stops before deploying the L1 portal. Fund that exact address using the network's supported Fee Juice flow, wait for the balance to become available and rerun. Alpha has no default SponsoredFPC deployment in the referenced snapshot. The script does not fund accounts, bridge fee tokens, deploy a paymaster or estimate an exact budget. Both accounts need enough funds, not merely a nonzero balance.

Set `AZTEC_WEB_WALLET_URLS` only to trusted, compatible web-wallet URLs if you use web wallets; injected wallet discovery also remains available. Optional `ALLOWLIST_NAMES` is a comma-separated list committed by the example application. A blank list leaves its allowlist root zero; the ordinary ownership gate still works.

### 3. Deploy and build

```sh
npm run deploy
npm run build:public
```

These are separate from `npm start`, which always starts a disposable local environment. The remote deploy command repeats preflight before reading keys, enables real proving, checks account balances, deploys portal → private registry → ExampleApp, and initializes the portal. Canonical ENS contracts are used; local fixtures and test keys are never substituted.

Addresses are saved after each successful deployment in `deployments/1-4248422647/progress.json`. If an attempt partially succeeds, the script refuses to blindly deploy another set. Inspect the saved addresses and complete/reconcile that deployment manually; do not delete the progress file just to retry. Automatic remote deployment resumption is not implemented.

On completion, `config.json` is saved alongside progress and copied to `public/config.json`; ABIs/artifacts are copied to `public/artifacts/`. Both pages read this configuration, so no addresses need to be pasted into UI source. Run `npm run build:public` **after** deployment. This refuses local deployment configurations and missing/mismatched canonical domains. The generated configuration contains public endpoints and contract addresses, never deployment keys or Aztec account secrets.

### 4. Serve and acceptance-test

Upload only `dist/` to your HTTPS static host. Serve directory indexes for `/try/`, `/app/` and `/widget/`; do not rewrite these routes to the landing page. Both `/app` and `/app/` should resolve to `app/index.html`.

`deploy/nginx.conf.example` provides the relevant Nginx configuration. `public/_headers` is copied into the build for hosts supporting that convention. In addition to the page headers below, serve `/embed.js` with `Cross-Origin-Resource-Policy: cross-origin`, so sites using COEP can include the launcher. The launcher is served from the same origin as NoirName, not a separate CDN domain. See `EMBEDDING.md`. Configure:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Serve `.wasm` as `application/wasm`, support `/widget/` and keep assets on the same origin. Public RPC endpoints must allow the frontend origin; do not expose a node's admin RPC. `npm run preview` is for a local build preview, not a production server. Do not run `npm start` as the public production service.

Before opening access, use an ENS name you control and compatible funded wallets to complete Send → claim → widget → application transaction, then test recovery. Each user's Ethereum account needs ETH for Send, and the Aztec wallet needs supported fee payment for claim/application calls. The integration does not automatically sponsor visitors' fees. Confirm wallet discovery, secure-channel verification and browser proving on the actual supported browsers.

Funded public deployment, production proof generation and external browser-wallet acceptance were not completed in this workspace. See `VERIFICATION.md` for the exact executed checks.

## Recovery

Immediately after Ethereum connection, /app shows a drag/drop or file-picker area for an existing recovery JSON. Select a v2 file and approve the recovery message in the same Ethereum account used to encrypt it. This is a signature request, not a transaction. Validated records resume at Send or Connect & claim; multiple records offer a name choice.

Recovery is optional in the App Download/Upload cards below the process, available after Check; Upload is available from the first screen. Wallet signatures encrypt/unlock files. Explicit downloads are snapshots; encrypted local cache updates do not download files. A pre-send file uses portal events to find a later mined transaction automatically. Return is a normal navigation; the widget reads names from encrypted Aztec notes, with no Ethereum/recovery or memory transfer. See RECOVERY.md and FLOW.md.

For external hosts configure `ALLOWED_RETURN_ORIGINS=https://shop.example,https://community.example` before deploying and building. Unknown `site` origins are rejected. All registrations still use the canonical NoirName `/app`. This release changes the registry ABI and notes: redeploy L1/registry/ExampleApp together. Included artifacts are rebuilt, so no compiler is required for normal startup.
