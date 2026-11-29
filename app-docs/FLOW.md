> Historical reference: the maintained technical documentation is in `5-mintlify-docs/`. This document may describe an earlier version or deployment.

# Implemented flow — v0.7.2

The flow includes the agreed changes and proposed UI features. English UI, IBM Plex Serif Medium, colored collapsed strips, equal-height panels, horizontal desktop layout and vertical mobile layout remain.

| Screen | Available actions | Result / recovery |
|---|---|---|
| Widget Connect | Connect Aztec | Direct discovery, symbol comparison, permissions, account choice. Errors stay here. No Ethereum or Backup. |
| Widget Choose | Select a private wallet name; Continue; Verify a new name | First valid name selected automatically. Labels are read from private notes and checked against claim namehash. The new-name link opens the longer App flow. |
| Widget empty | Verify a name | Bright action to the configured NoirName `/app`, with safe return parameter. No Add action on other screens. |
| Widget Confirm | Confirm transaction | Shows requester, selected private name, fixed ExampleApp destination and exact privacy scope; inline explanation; the action requests the wallet directly. Errors stay; no false success. |
| Widget Done | Choose another name | Mined transaction hash; choosing again rereads wallet notes. |
| App 1 | Use wallet extension | One button, no extra text in the connection card. Requests the extension directly, including local mode. Upload is available below. |
| App 2 | Enter ENS name; Check | Normalization and portal ownerOf check; invalid/not-owned stays. When the Aztec wallet is connected and already has this verified name, the App skips creating another claim. Otherwise success creates a random secret and enables Download. |
| App 3 | Send / Wait for transaction | Inline public/private data and backup warning, one direct L1 send. Known hash is reused. Receipt/event checks then live Aztec waiting. No manual hash input. |
| App 4 | Connect Aztec & claim / Claim | Connect, check for existing claim, wait for message readiness and request claim directly. Explanation stays in the step. Existing wallet claim skips duplicate submission. Pending/timeouts can retry. |
| App 5 | Return to site; Verify another name | Real navigation back to initiating widget, or own Try by default. Another name starts at 2 with Ethereum connected, otherwise 1. |
| Backup Download | Download recovery | Snapshot at click; direct wallet signature and immediate JSON download. Key reused in-session. Saved step/outdated indication. |
| Backup Upload | Upload / drop one JSON ≤1 MB | Upload module progress; connect/sign/decrypt/validate; choose record if multiple; confirm switch if another name is active. Errors/cancel keep current progress. Prepared → Send; sent/claimed → claim recheck. |
| Completed steps | Click a colored strip | Read-only summary and Resume current step. Future steps unavailable. |

## Resolved specification questions

- **L1 privacy:** portal checks ENS registry/NameWrapper ownership. Public calldata/event includes Ethereum address, namehash, secretHash and bridge metadata, not a plaintext name or secret. Namehash dictionary guessing remains possible. Claim names are private encrypted note metadata.
- **Widget privacy:** the configured ExampleApp only checks existence of a claim; it does not receive an ENS name or provide a site-specific login. The NoirName page displays the selected name locally. UI does not falsely promise that public Aztec transaction metadata is hidden. Integrators do not receive a result callback in this release.
- **Wallet screens:** recovery signing text is controlled and shown in advance. Ethereum wallet card describes portal/chain/0 ETH/calldata/gas. Aztec cards describe actual inputs, destination and public/private data, without inventing Azguard's wallet-controlled UI.
- **Returns:** same-origin widget routes or explicit configured ALLOWED_RETURN_ORIGINS only. Registration origin is always NoirName. External launchers carry host origin for display; unregistered origins are rejected. App returns to its initiating NoirName widget URL, which can then use the new wallet claim.
- **Proposed UI features:** included now: inline explanations, read-only completed steps, live message status, backup snapshot indication, dedicated upload progress and switch confirmation.
- **Existing deployments:** new private name notes and claim ABI require a coordinated redeployment. There is no automatic old-claim or recovery migration.

## Limits kept explicit

An unmined transaction hidden by an RPC cannot always be rediscovered from a file captured before that transaction existed. Wait for mining and retry import before sending again. Once a transaction hash is known in this session/file, Send never submits a replacement. Mainnet transactions, user approvals in actual browser extensions and their exact confirmation presentation require manual acceptance on the operator's deployment; automated local testing is described in VERIFICATION.md.


## Recovery modules

Download and Upload are two independent gray cards below the process (stacked on mobile). Download: “Save a recovery file to resume after a reload or interruption.” Upload: “Session interrupted? Drop your saved recovery file here to continue.” Upload has a visible file drop/selection field. All recovery signature context is inline. There is no Activity journal and no preliminary Open wallet warning dialog. Wallet/account choice and secure-channel verification are functional connection steps, not extra warnings.
