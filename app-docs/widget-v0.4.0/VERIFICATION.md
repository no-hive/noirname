# Verification — working v0.4.0

Prepared 2026-10-21. This release combines the supplied landing and the Alpha 5.2.0 application, adds an embeddable launcher and the full registration/return routes. It is a working intermediate release.

## Executed for this release

- `npm ci --ignore-scripts --no-audit --no-fund` completed on Node 24/Linux.
- All **13 Node tests** passed: the previous nine SDK/recovery/network tests plus four new embed/origin checks.
- Origin tests exercise a launcher on a foreign website, script-origin URL selection, safe separate-tab attributes, automatic and manual mounting, literal label insertion, local development, registration/return URLs and rejection of unsafe canonical domain values.
- Production Vite/Solidity build passed with entries for `/`, `/try/`, `/app/`, `/widget/`. The small `embed.js`, landing image/style, host headers and compatibility redirect are included in the build.
- **16 live local HTTP/proxy checks** passed after deploying the local Ethereum/Aztec stack. They cover the landing, Try, app, widget, slashless route redirects, loader, landing CSS/image, configuration, contract artifacts, UI module and both RPC proxies. The checks verify isolation headers and the loader's cross-origin resource header.
- `npm run build:public` correctly rejected the generated local-chain configuration; it did not publish test accounts. The failure in `public-guard.log` is the expected negative case.
- Artifact/source integrity check and JavaScript syntax checks passed.

Logs are in `widget-v0.4.0/`.

## Preserved baseline

The SDK, Aztec/Noir sources, L1 contract logic and shared transaction protocol were not changed. The previous release's 19 Noir/TXE tests, 17 local transaction scenarios and read-only Alpha mainnet preflight are retained as **previous results**, not claimed as rerun for this UI release. See `alpha-5.2.0/base-release-verification.md`, `alpha-5.2.0/` and `verification-results.txt`.

## Remaining limits

No interactive browser click-through or acceptance with an external Aztec wallet was completed in this environment. Mobile CSS is included; actual device rendering and browser proving still need acceptance testing. HTTP/module delivery checks and Node DOM mocks are not a substitute for those browser checks.

No funded public deployment or production-proof submission was performed. Public use requires deployment, funded wallets, compatible infrastructure, HTTPS and headers as described in `DEPLOYMENT.md`. The launcher calls the included ExampleApp; arbitrary third-party app transactions and cross-origin success callbacks are not part of this draft.

Existing compiler Brillig diagnostics and local simulated-proof limits remain in the baseline reports. This release is not a security audit or a production-readiness certification.

## Reproduce

```sh
npm ci --ignore-scripts
npm run test:unit
npm run build
node tests/http-smoke.mjs
```

The full existing transaction suite remains available via `npm test` or `npm run test:e2e`.
