> Historical reference: the maintained technical documentation is in `5-mintlify-docs/`. This document may describe an earlier version or deployment.

# Verification — direct wallet actions v0.7.2

Current update: 37 unit tests and 11 DOM scenarios passed, including single-button extension connection (also for local mode), extension rejection, inline transaction context, direct signature/send/claim/confirm actions without preliminary warning dialogs, separate Download/Upload modules, recovery field drops, restore/switch cancellation and existing-claim reuse. Solidity/Vite production build, JavaScript syntax and the Aztec source/artifact manifest passed. Current results: `direct-v0.7.2/`.

The first App step has only Use wallet extension, with no descriptive text or second action. All other transaction/recovery explanations are in their own cards. Activity and its event collection were removed. Wallet selection, account selection, connection-symbol comparison and recovery-process selection/switching remain functional dialogs. The wallet extension itself still controls its native approvals. No actual extension was approved manually during this update; DOM tests mock wallet/network boundaries. Contracts, processed Aztec artifacts and the separate wallet-test mode were not changed or redeployed. Earlier chain/visual-release reports below are historical.

---

# Verification — compact interface v0.7.1

UI update on top of the attached v0.7.0 archive. Current checks: 37 unit tests (including responsive About/Try sizing), 10 DOM flow scenarios, production Solidity/Vite build, JavaScript syntax and the existing Aztec source/artifact manifest. No contract source, artifact, wallet or protocol changes were made; the v0.7.0 chain test results below remain historical, not new executions in this update. Current logs are in `compact-v0.7.1/`.

Try removes project links and matches About's frame height using an inert layout reference at the current width, remeasured on resizing and font readiness. No wallet state enters that reference. Process cards are 260 px internally on desktop and 300 px on mobile. Backup is a gray card below the process with Download/Upload; the whole card accepts recovery-file drops. Approval explanations remain available before opening a wallet. DOM tests run with a 384 MB heap cap for consistent garbage collection in constrained environments. No interactive browser screenshot or actual extension acceptance was performed for this visual update.

---

# Verification — new flow v0.7.0

Prepared 2026-10-22. Node 24 / Linux, Aztec JS + aztec-nr + native Barretenberg 5.2.0, Noir 1.0.0-beta.25, Foundry 1.5.1, Solidity 0.8.30. Current logs: `new-flow-v0.7.0/`. Earlier reports remain historical.

## Executed

- **35 unit tests**: real EOA recovery signatures and Web Crypto encryption, cancellation and atomic preview/commit, click-time snapshots, strict private name decoding/hash validation, safe return origins, pending receipt recovery and uncached Ethereum-tip scans, wallet-test guards and existing protocol helpers.
- **10 DOM flow scenarios**: actual UI module, actual recovery store/crypto, simulated DOM with mocked wallet/network boundaries. Includes empty widget, pre-request Open wallet gate, optional sidebar Backup, invalid name errors, read-only completed steps, one-time signing for repeated downloads, Send and outdated snapshots, rejected claim/confirm retry, independent fresh widget, Upload from screen 1, cancelled/confirmed process switching, multiple names and checking an existing claim without another transaction.
- **22 end-to-end checks** on actual local Anvil + Aztec 5.2.0: portal ownership/authentication, actual L1 Inbox, pre-send file rediscovery after mining, fresh signature restore, private claim/name note creation, discovery in a **fresh wallet/PXE session** with no app memory/recovery, authorized ExampleApp, allowlist errors and replay rejection.
- **21 Noir/TXE tests**: existing proof predicates/authwits/replay checks plus three-chunk private name notes (255-byte metadata) and oversized-name rejection.
- L1 unit suite: initialization, owner checks, wrapper, field boundaries, both entrypoints and ownership changes.
- **16 HTTP/proxy checks** with a new local stack: landing, inline Try, App, standalone widget, script/assets/artifacts, entry module, Ethereum and Aztec proxies, directory redirects and isolation headers. Responses are consumed fully.
- Wallet-test smoke: real local Anvil transaction/hash/mined receipt, metadata-only local Aztec probe, no Aztec sends; regular mode has no test configuration.
- Solidity/Vite production build, JavaScript syntax and Aztec source/artifact manifest passed. Native processed artifacts include verification keys. Normal startup does not require Noir compilation.

Expected rejection cases print errors such as Existing nullifier or Transaction rejected; they are deliberate assertions, not failed positive tests. DOM tests do not masquerade as real extension approvals.

## Limits

Real MetaMask/Azguard extension UI, account/symbol approval, native file picker and visual browser acceptance were not manually exercised here. Chromium installation could not complete in this environment; UI behavior was checked in a simulated DOM, while blockchain behavior used actual local networks. No public deployment, mainnet spending or production proof generation was performed. Aztec local network uses its normal simulated-proof mode. No cryptographic audit is claimed.

Recovery needs a supported EOA reproducing the same personal_sign signature. Old password files need the previous app. New name-note ABI requires a joint redeployment; v0.6 wallet claims/recovery are not migrated automatically. A pre-send file cannot always discover a hidden pending remote-RPC transaction until mining; a known hash is never resent.

## Reproduce

```sh
npm ci --ignore-scripts
npm test -- --suite unit
npm test -- --suite l1
npm run test:e2e
npm run build
node tests/http-smoke.mjs
npm run test:wallet-test
```

`npm run test:flow` runs DOM scenarios independently. Noir/TXE reproduction uses the pinned toolchain and a running TXE server, as described in DEVELOPMENT.md. The local-network tests and TXE must each run in an environment where their child services are reachable.
