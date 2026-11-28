# Verification

Prepared 2026-10-20. Tested on the supplied Linux workspace with Node 24, Aztec 5.2.1 and Foundry 1.5.1.

## Passed

- Solidity 0.8.30 compilation of the modified portal and local/test fixtures.
- Five Node tests: full bytes32 portal encoding, Merkle paths, owner-bound capsule serialization, distinct claim selectors, recovery encryption/tamper/wrong-password handling.
- Independent L1 tests on Anvil: initialization authorization and single-use, invalid dependencies, field boundaries, unknown names, wrapped and unwrapped ownership, ownership changes, both entry points.
- Vite production build of the application and widget.
- Normal local startup and HTTP smoke: both pages, deployment config, portal/registry artifacts, transformed UI module, COOP/COEP headers, Ethereum proxy and Aztec proxy.
- Seventeen end-to-end checks using actual local Ethereum transactions, Aztec's own L1 contracts/Inbox, deployed NoirName contracts and EmbeddedWallet. Both successful and intentionally rejected cases were executed.

The end-to-end checks verify matching networks; wrapped/unwrapped ownership; identical L1/SDK content hashes; initialization protection; unauthorized/unregistered/invalid-field rejection; actual Inbox leaf/index; message readiness; wrong secret rejection; successful claim; private claim discovery; message-consumption replay rejection; authorized application call; accepted allowlist membership; rejected incorrect membership path; rejected one-use action replay with a fresh authorization nonce.

The `Existing nullifier` error near the end of the end-to-end log is expected: the suite deliberately sends a replay and asserts its rejection. It is not a failed positive test.

The unchanged Aztec source was previously checked, compiled, AVM-processed, supplied with verification keys, and passed 19 Noir/TXE tests. Original results and compiler diagnostics are retained in `previous-aztec-verification/`. This project adds a source/artifact checksum manifest and exercises those artifacts through actual local wallet transactions.

## Limits of verification

- Aztec's standard local-network mode accepts simulated proofs and synthetically settles epochs. These results verify integration and contract execution, **not production cryptographic proof generation or verification**.
- The compiler previously emitted Brillig underconstraint diagnostics at framework oracle and local capsule sites while exiting successfully. They remain recorded and need expert review before production deployment; they were not hidden or disabled.
- No funded public-network deployment, real Ethereum mainnet fork, external browser-wallet acceptance test, or interactive browser rendering/click-through test was completed. Browser delivery/build and the shared transaction implementation were tested separately.
- The remote deploy script has preflight checks and progress recording but was not executed with real funds. It requires compatible Aztec 5.2.1 infrastructure and a funded account; automatic recovery of partially completed remote deployments is not implemented.
- No security audit or production-readiness claim is made.

## Reproduce

```sh
npm ci --ignore-scripts
npm test
node tests/http-smoke.mjs
```

For the preserved Noir unit suite and rebuilding artifacts, see `DEVELOPMENT.md`.
