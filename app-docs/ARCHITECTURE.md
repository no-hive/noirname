> Historical reference: the maintained technical documentation is in `5-mintlify-docs/`. This document may describe an earlier version or deployment.

# Architecture and guarantees

## Transaction path

The frontend normalizes the ENS name using `viem/ens`, computes the complete EIP-137 namehash and checks `NamePortal.ownerOf`. The portal repeats ownership validation inside the actual transaction, so a stale frontend check grants nothing.

The browser generates a random nonzero Aztec field secret and computes the SDK's `computeSecretHash`. Optional recovery v2 uses a readable Ethereum `personal_sign` message bound to NoirName origin, chain, deployment, signing account and random recovery key ID. HKDF-SHA-256 derives a non-extractable AES-256-GCM key from the verified canonical EOA signature; every encryption has a fresh random IV and authenticated header. Neither the signature, AES key nor raw secret is persisted or sent to a backend. Only the public header and ciphertext are cached/downloaded after opting in. Without Backup, the run stays in JavaScript memory only.

`bridge(nameHash, secretHash)` verifies the ENS record owner (or NameWrapper owner), then calls Aztec's Inbox. The message content is exactly `uint256(sha256(abi.encodeWithSignature("mint_to_private(bytes32)", nameHash))) >> 8`. All 256 namehash bits are retained. `NameBridged` exposes the authenticated leaf and message index. The old `enter_noirname` entry point still returns `true` and emits the same event.

The private registry consumes that message using the portal address, secret and index, then creates a private non-transferable ClaimNote owned by the Aztec caller. The secret is a bearer credential: whoever obtains it first can claim. Protect the recovery file and never publish the recovery signing response.

The widget reads `list_claims` and `list_name_chunks` through the connected wallet/PXE. It decodes encrypted private display metadata and checks each normalized name against its authenticated ClaimNote namehash. It never uses recovery records or Ethereum. A cached claimed flag is never sufficient.

For an application transaction, NoirName supplies an owner-bound capsule and an AuthWit for the precise nested call, application address, nonce, chain and rollup version. `ExampleApp.enter` calls `assert_has_claim` in the same transaction. `use_once`, allowlist checks, app pseudonyms and the voting example remain available in the Noir contract and integration guide.

## What changed in L1

- Explicit immutable ENS registry and wrapper dependencies, with code checks. The mainnet deployment script pins the canonical Ethereum ENS addresses; fixtures are used only on local chain 31337.
- Initialization validates registry, rollup, Inbox and a nonzero field-valid L2 address; only the deployer can initialize, once.
- `ownerOf` and `contentHash` are public read methods.
- `bridge` returns leaf/index; `enter_noirname` is retained for compatibility.
- `Initialized` and `NameBridged` events support configuration verification and recovery.
- Zero/out-of-field secret hashes fail explicitly; sending before initialization fails explicitly.
- Minimal interfaces match Aztec 5.2.0 ABI. End-to-end tests exercise the real local Inbox, not the unit-test fixture.

The constructor signature has changed to `(address ensRegistry, address nameWrapper)`. The uploaded fork tests are preserved as reference; they are not automatically compatible with the new constructor or stronger validation. The maintained tests are under `tests/`.

## Privacy and scope

The Ethereum transaction exposes the sender, namehash and secret hash. The claim does not publicly put the ENS name into the application transaction. A namehash is not encryption: a guessed name can be checked against it. Timing, network metadata and a very small anonymity set can still correlate activity.

The claim attests control at the L1 transaction time. It does **not** track later ENS transfers, expiration or revocation. For an unwrapped name, ownership means the ENS registry's record owner/controller, not a separate registrar ownership proof. GWEI names are not implemented.

Multiple L1 messages can create multiple claims for the same name. One-use nullifiers are per claim, application and scope, not one per human or ENS name. Consumer policies must account for that.

`ExampleApp.enter` is an atomic gate example and intentionally has no application business effect after the assertion. A real application must put its protected action after the assertion in the same transaction. Do not accept a frontend success flag as authorization.

The private name can be known to the user's NoirName UI. A third-party contract receives only the result/pseudonym the selected method exposes. A third-party website that controls the JavaScript collecting secrets could steal them; contract privacy does not make malicious frontend code safe. Keep trusted NoirName wallet code on its own origin when embedding. The current `/widget/` page targets the configured ExampleApp; it is not an arbitrary-app public embedding SDK.


## v0.7 private names and product separation

ClaimNote remains the constrained ownership witness (namehash limbs and claim key). Claim now also accepts nine 31-byte field words and a UTF-8 byte length up to 255. It atomically creates up to three private NameNotes (three words per chunk), each keyed to the same claim, in the same owner-scoped private set. Chunking keeps encrypted notes below Aztec private-log limits. `list_claims` and `list_name_chunks` are wallet utility reads; they are not ownership proofs and must not be accepted by a third-party contract as proof.

Name metadata is deliberately display data: the circuit does not recompute ENS Unicode normalization or keccak namehash from it. Before offering a name, the widget decodes UTF-8 strictly, validates chunk consistency, normalizes through viem ENS and recomputes its full ENS namehash against the authenticated ClaimNote. Invalid labels are ignored. Constrained proof methods continue to use ClaimNote, not untrusted labels. Names remain encrypted in on-chain logs, readable by the holder's wallet and the authorized NoirName UI.

The widget never opens the recovery store and never requests Ethereum. Returning from App is a real navigation. The wallet's private notes are the only product handoff. The included ExampleApp establishes presence of a claim, not a named/site-bound login; the UI states that precisely.
