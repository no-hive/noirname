# Verification — Alpha 5.2.0 release

Prepared 2026-10-20. Release 0.3.0; Linux, Node 24, Aztec 5.2.0, Foundry 1.5.1, Solidity 0.8.30. These are executed checks, with logs in `verification-results.txt` and `alpha-5.2.0/`.

## Passed

- Reinstalled pinned 5.2.0 SDK/runtime dependencies and updated the lockfile.
- Recompiled both Noir contracts against `aztec-nr` v5.2.0 with Noir `1.0.0-beta.25+75061fab15986eedee4e7d9104ff87dd9fa4ca10`, matching the compiler version in the upstream 5.2.0 artifacts.
- AVM processing and verification-key generation completed for both artifacts with the binary bundled in `@aztec/bb.js@5.2.0` (its own version string is `5.2.0-nightly.20260807`). Refreshed source/artifact SHA-256 manifest.
- All 19 Noir/TXE tests passed on 5.2.0, including private ownership, app authorization, replay prevention, scoped use, pseudonyms and allowlist membership.
- All nine Node tests passed: five existing SDK/recovery tests and four Alpha network preflight tests. The added tests reject wrong chain/version, disabled proving, wrong registry/rollup/Inbox addresses, empty dependency code and canonical contract changes.
- Solidity compilation and independent Anvil L1 tests passed: initialization protection, invalid dependencies, field boundaries, unknown names, wrapped/unwrapped ownership, ownership changes and both portal entry points.
- Vite production build passed for the application and widget.
- Eight HTTP/startup smoke checks passed: both pages, configuration, portal/registry artifacts, transformed UI module and both RPC proxies. Isolation headers were checked on the HTTP routes.
- All 17 integration checks passed against actual local Ethereum transactions, Aztec's L1 Inbox and the deployed NoirName contracts using EmbeddedWallet.
- **Read-only live mainnet preflight passed** with `https://aztec-mainnet.drpc.org` and `https://ethereum-rpc.publicnode.com`: SDK 5.2.0, Ethereum chain 1, rollup 4248422647, real-proofs flag, pinned L1 addresses, dependency code, canonical rollup, Inbox and version. No account keys or funded transactions were used. This is a point-in-time result; run preflight with your own endpoints before deployment.

The integration checks cover network agreement, ENS ownership, content-hash equality, initialization protection, unauthorized/unregistered/invalid-field rejection, Inbox leaf/index, L1 message readiness, wrong secret rejection, successful claim, private claim discovery, message replay rejection, authorized application call, accepted allowlist membership, rejected invalid membership path and one-use action replay rejection with a fresh authorization nonce.

The `Existing nullifier` error near the end of the integration log is expected: the suite deliberately sends a replay and asserts rejection. The full suite ran before the additional four preflight unit tests were added; the final nine-test unit suite ran separately and passed. Historical 5.2.1 reports are preserved under `previous-5.2.1-verification/`, not presented as current results.

## Limits

- Local Aztec integration uses simulated proofs and synthetic epoch settlement. It checks contract execution and integration, **not production cryptographic proof generation or verification**. Live RPC reporting `realProofs: true` does not mean this project's proofs were submitted or verified on mainnet.
- Compiler Brillig underconstraint diagnostics remain in `alpha-5.2.0/compiler-diagnostics.txt`, including framework oracle and capsule sites. Compilation succeeded; these diagnostics still need expert review before production use.
- No funded public deployment, real mainnet fork, external browser-wallet acceptance test, or interactive browser click-through was completed. Browser delivery/build and the shared transaction implementation were tested separately.
- Server-side RPC success does not verify browser CORS, cross-origin isolation with a particular wallet, wallet fee payment or browser proving performance. The SDK build also emits dependency/import and large-chunk warnings, retained in the logs.
- Remote deployment requires funded accounts and performs real proving. Partial remote deployment requires manual reconciliation; automatic resume is not implemented.
- No security audit or production-readiness claim is made.

## Reproduce

```sh
npm ci --ignore-scripts
npm test
node tests/http-smoke.mjs
# After copying .env.example to .env and supplying Ethereum endpoints:
npm run check:network
```

For Noir/TXE tests and artifact rebuilding, see `DEVELOPMENT.md`. For actual network setup, see `DEPLOYMENT.md`.
