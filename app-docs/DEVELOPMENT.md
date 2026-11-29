> Historical reference: the maintained technical documentation is in `5-mintlify-docs/`. This document may describe an earlier version or deployment.

# Development

Pinned versions: Aztec JS / aztec-nr / Barretenberg 5.2.0, Noir 1.0.0-beta.25, Solidity 0.8.30, Foundry 1.5.1, viem 2.57.5. The lockfile pins transitive dependencies. Normal startup uses the included compiled Aztec contracts and verifies their source/artifact SHA-256 manifest.

## Changing L1 or the UI

L1 is recompiled on startup and `npm run build`. The browser receives the current ABI automatically after deployment. Vite provides live reload while `npm start` is running. Changing a contract requires restarting/redeploying; frontend hot reload does not change deployed bytecode.

The source modules used by the UI are also exercised by the end-to-end suite: `src/protocol.mjs`, `src/claims.mjs`. `src/vault.mjs` uses the Web Crypto API in browsers and Node.

## Changing Noir

Install the official Aztec **5.2.0** toolchain using its versioned installer instructions, with `aztec` and matching `nargo` on PATH. Official documentation: https://docs.aztec.network/developers/getting_started

```sh
npm run build:aztec
npm run test:e2e
```

`build:aztec` runs `aztec compile --workspace`, copies both processed artifacts and updates the source/artifact manifest. Keep AVM processing and verification-key generation enabled. A bare nargo JSON is not interchangeable with the processed artifact.

To run the included Noir tests with TXE, start `node node_modules/@aztec/txe/dest/bin/index.js` on a free TXE_PORT, then from `2-aztec-net-contracts` run `nargo test --package noirname_tests --oracle-resolver http://127.0.0.1:<port> --test-threads 1`. This requires the pinned compiler and compatible native runtime. The 5.2.0 test result and compiler diagnostics are retained in `app-docs/verification-results.txt` and `app-docs/alpha-5.2.0/`. Earlier reports remain in the historical verification directories.

## CI

`npm test -- --suite <name>` is the single test entry point. The included workflow uses changed paths: L1 edits run L1 checks plus bridge integration; Noir and shared protocol edits run integration; UI edits run SDK/recovery tests and the frontend build. Toolchain/package/shared deployment changes run all suites. Documentation-only changes do not launch chains.

The uploaded mainnet fork suite lives in `reference/`. It needs a mainnet RPC, a verified Aztec governance address and adaptation to the new constructor. No mainnet fork test was run without those inputs. The maintained default tests require no paid RPC service.
