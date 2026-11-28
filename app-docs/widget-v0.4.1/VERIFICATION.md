# Verification — working v0.4.1

Prepared 2026-10-21. This correction mounts the actual wallet/name/transaction interface inside Try and makes Add a new name prominent. The application, wallet SDK, contracts and transaction protocol remain unchanged.

- All 14 Node tests passed, including an explicit regression check that Try loads the real UI module with inline widget mode and has no intermediate launcher or iframe.
- The production Vite/Solidity build passed for landing, Try, app and standalone widget.
- All 16 local HTTP/proxy checks passed after starting local Ethereum + Aztec and deploying the contracts. The Try check now requires the actual inline UI rather than the launcher. Redirects, isolation headers, external launcher resource header and both RPC proxies were checked.
- The registration domain remains pinned to NoirName. The return link now goes to /try/?resume=1 so users return to the embedded interface.
- Scoped runtime CSS keeps landing styles separate. The Add action uses a bright lime filled style and plus sign.

Current logs are in widget-v0.4.1/. Previous release checks remain in widget-v0.4.0/ and alpha-5.2.0/. Historical Noir/TXE and transaction tests were not rerun for this UI correction.

No interactive browser/device acceptance or funded public deployment was performed. Existing external-wallet, production proving and compiler-diagnostic limits still apply. This is a working intermediate release. See DEPLOYMENT.md and EMBEDDING.md for setup.
