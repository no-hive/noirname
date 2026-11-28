# Verification record

Date: 2026-10-19. Prototype source, Aztec 5.2.1 / Noir 1.0.0-beta.25.

## Completed checks

- `nargo check --workspace`: passed.
- `nargo compile --workspace`: passed; produced registry and example contract artifacts.
- Official Barretenberg 5.2.1 `aztec_process`: passed for both artifacts, including AVM transpilation, ABI name processing and private-function verification key generation.
- `nargo fmt`: completed.
- `node --test sdk/helpers.test.mjs`: **4 passed, 0 failed**.
- L1 content encoding checked against the actual NoirName portal source and an independent Solidity ABI / SHA-256 test vector; all 256 namehash bits are retained.

The compiler emitted Brillig underconstraint diagnostics in framework oracle code and the local capsule read, plus constant-return warnings, while returning exit code 0. These diagnostics were not suppressed by disabling constraint checks. Successful compilation and test execution are not a circuit soundness audit; the diagnostic sites require review before deployment.

## Contract execution tests

`nargo test --package noirname_tests --oracle-resolver http://127.0.0.1:18082 --test-threads 1 --silence-warnings`: **19 passed, 0 failed** in the final run.

This includes 4 pure hash/encoding checks and 15 contract execution cases: claim discovery/reuse, authorized nested app calls, rejection without AuthWit, allowlist membership/nonmembership, forged selectors and foreign owners, repeated L1 message consumption, incorrect L1 sender/content/secret, repeated action rejection, distinct action scopes, stable pseudonyms with fresh authorizations, and a fresh AuthWit failing to bypass the one-use vote budget.

An earlier run found that the local claim listing requested 16 notes while the pinned framework allows 10 per page. The utility was corrected to 10, the contracts were rebuilt and postprocessed, and the complete 19-test suite passed afterward.

## Environment and scope

This host reported an empty `os.cpus()` array; the test process used a local Node preload that supplies one worker only for that condition. No contract or framework source was modified for it.

The native compiler's automatic plain-HTTP CRS retrieval was unavailable. Canonical compressed CRS bytes were fetched over HTTPS; all eight complete 4 MiB chunks were independently checked against the SHA-256 constants pinned in the Aztec 5.2.1 source before key generation.

Not performed: live network deployment, end-to-end wallet transaction, proof generation/verification for a real transaction, security audit, or git push. The wallet snippet in `app-docs/INTEGRATION.md` matches the installed SDK interfaces but has not been exercised against a deployed application.

The archive contains source and documentation, without toolchain binaries, dependencies or generated deployment artifacts. Rebuild with the pinned toolchain before deployment.
