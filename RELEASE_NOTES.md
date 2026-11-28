# NoirName 0.6.0 — wallet-signed optional recovery

- Recovery encryption uses an explicit readable Ethereum message signature, HKDF-SHA-256 and AES-256-GCM; no password input.
- New-name flow offers Download recovery file / Skip. Skip has no signing, download or secret persistence.
- Immediately after Ethereum connection, /app offers a recovery drag/drop and file picker.
- Import validates, merges and resumes progress. The widget unlocks labels through the original Ethereum wallet signature.
- Return to Try preserves in-memory progress and connections in the same document, so Skip can still use the newly claimed name immediately.
- Recovery format v2 is intentionally different from earlier password files. v1 needs the previous application.
- The real-wallet test mode remains separately opt-in; contracts/protocol are unchanged.

# NoirName 0.5.0 — real-wallet test mode

- Added an opt-in local wallet test view directly on Try, app and standalone widget routes.
- MetaMask discovery (EIP-6963 plus injected-provider fallback), local Anvil add/switch, user-signed zero-value self transaction, pending hash and mined/reverted status.
- Local Anvil faucet funds only gas on chain 31337; both the configured RPC and wallet network are checked before signing.
- Azguard discovery uses @aztec/wallet-sdk, user channel verification and read-account capability only. No Aztec transaction permission or transaction UI.
- Dedicated loopback-only configuration, local network version auto-detection, Anvil-only startup/reuse and production dead-code exclusion.
- Added local Anvil integration tests, SDK connection/permission tests and manual browser acceptance instructions.

# NoirName 0.4.1 — inline Try correction

- Try now mounts the actual wallet/name/transaction widget directly inside the supplied landing interface. The intermediary Open NoirName launch button is removed from Try.
- Scoped runtime CSS and dialogs preserve the surrounding landing styles; mobile stacking remains in place.
- Add a new name is a bright lime filled button with a plus sign.
- Registration still always opens NoirName's own /app; after claiming, Return to widget now returns to the inline widget on /try.
- External embed launchers and the standalone /widget route remain available.

# NoirName 0.4.0 — working widget release

- Combined the supplied About/Try landing with the real application in one project.
- Moved the full verification procedure to `/app/` and connected Try to the widget launcher.
- Added `/embed.js` for foreign websites. Wallet activity runs on NoirName in a separate tab/window.
- Add a new name always opens the configured NoirName origin's `/app/`, never the embedding website's route.
- Added return to the widget, encrypted local recovery reuse, and an Add action before unlocking an existing vault.
- Added PUBLIC_SITE_ORIGIN, public-build guard, hosting examples, embedding docs and focused checks.
- Kept the existing Alpha 5.2.0 contracts and protocol. This is an intermediate working release, without a live funded deployment or arbitrary third-party transaction adapters.
