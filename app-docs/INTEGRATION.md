> Historical reference: the maintained technical documentation is in `5-mintlify-docs/`. This document may describe an earlier version or deployment.

# Integrating NoirName in an Aztec contract

Requires Aztec **5.2.0**. The complete compiling example is `example/src/main.nr`.

## 1. Add a dependency and pin the registry

```toml
[dependencies]
aztec = { git = "https://github.com/AztecProtocol/aztec-nr", tag = "v5.2.0", directory = "aztec" }
noirname_registry = { path = "../registry" } # adapt to your workspace
```

Import `noirname_registry::NoirNameRegistry`. Store its trusted deployed address in `PublicImmutable<AztecAddress, Context>`. Do not accept an arbitrary registry address from a user. For list gating, also store or otherwise authenticate the allowlist root.

## 2. Call one of these inside your private function

```noir
// `registry` and `root` must come from the application's trusted configuration.
let holder = self.msg_sender();

// A. Has a claim:
self.call(NoirNameRegistry::at(registry)
    .assert_has_claim(holder, action_scope, authwit_nonce));

// B. Name belongs to the application's allowlist:
self.call(NoirNameRegistry::at(registry)
    .assert_in_set(holder, root, action_scope, authwit_nonce));

// C. Once per claim, this application, and this action_scope:
self.call(NoirNameRegistry::at(registry)
    .use_claim_once(holder, action_scope, authwit_nonce));

// D. Stable identifier for the selected claim in this application:
let pseudonym = self.call(NoirNameRegistry::at(registry)
    .get_app_pseudonym(holder, authwit_nonce));
```

Choose **one** call for a given permission. Each delegated call consumes its AuthWit. Use a fresh nonce for another call; do not copy all four calls into one flow with the same nonce.

For an allowlisted vote, use the combined method:

```noir
self.call(NoirNameRegistry::at(registry)
    .use_claim_in_set_once(holder, root, election_id, authwit_nonce));
// Execute the vote effect in this same transaction.
```

The application must bind `holder` to its authenticated actor, derive the relevant action scope, and perform the protected effect in that same transaction. An external user-supplied boolean or a previous standalone check is not an authorization.

`action_scope` is the budget being consumed: e.g. one election ID. Do not include a user's candidate choice, timestamp or authorization nonce if those would allow the same user to acquire a new budget. Separate multiple features with their own fixed domain/tag before constructing their scope. The example app is intentionally a small demo; production elections also need open/close and policy checks.

## 3. Prepare local wallet data and authorize the nested call

Below, `registry` and `app` are generated JS contract bindings connected to the user's **trusted wallet**. `owner` is its Aztec account. Claim selection and Merkle proof construction belong in that wallet/local NoirName integration, not a server.

```js
import { Fr } from '@aztec/foundation/curves/bn254';
import { claimCapsule } from './src/claims.mjs';

const scope = new Fr(7);              // same scope the app will use
const nonce = Fr.random();            // fresh authorization, not the one-use budget
const capsule = await claimCapsule({
  registry: registry.address,
  owner,
  app: app.address,
  scope,
  nonce,
  key: selectedClaimKey,              // wallet-local secret selector
  proof: memberProof,                 // { leafIndex, siblings }; omit for non-list checks
});

// EXACT registry call the app will make; caller is the app, not the user's account.
const nested = registry.methods.assert_has_claim(owner, scope, nonce);
const auth = await wallet.createAuthWit(owner, {
  caller: app.address,
  call: await nested.getFunctionCall(),
});

await app.methods.enter(scope, nonce)
  .with({ authWitnesses: [auth], capsules: [capsule] })
  .send({ from: owner });
```

The JS example assumes bindings generated with Aztec 5.2.0. It has not been run against a deployed wallet/network in this delivery. It is not a replacement for the wallet's normal fee and capability setup.

For `assert_in_set`, authorize that exact function with the app's actual root; for `use_claim_once`, authorize that function instead. For `vote`, authorize `use_claim_in_set_once(owner, root, electionId, nonce)` and supply the corresponding membership capsule. For `get_app_pseudonym`, prepare the capsule with **scope zero**, matching its implementation.

Alternatively, the trusted NoirName wallet code can locally simulate `prepare_witness(owner, app, scope, nonce, key, index, siblings)`. That utility writes the same capsule without a transaction. It must be executed in the same wallet/PXE that later proves the call. `list_claim_keys(owner, page)` is a paginated wallet utility for selecting a claim; never send its output to a backend or include it in consumer contract arguments.

## 4. Build a list

```js
import { buildAllowlist } from './src/claims.mjs';
const tree = await buildAllowlist(normalizedEnsNamehashes);
// Pin tree.root in the application's policy.
const memberProof = tree.proof(memberIndex);
```

The MVP supports an **ordered depth-8 tree: up to 256 names**. Each bytes32 namehash is split into two big-endian u128s, hashed as a domain-separated leaf; unused leaves are Field zero. Branches have a different domain. Publish the full list/tree data so users can construct witnesses locally; requesting a specific proof from your backend can reveal which member they are. Never pass the member index/path through your contract's inputs.

An app receives only successful verification, a one-use nullifier effect, or an app pseudonym. Its contract author cannot read the ENS name from private note storage simply by owning the app. However, a one-member list identifies the name by inference. Public effects and an app's own frontend can also disclose information. Review what the wallet is asked to reveal.

## 5. Pseudonyms and repeat actions

- A pseudonym is stable **per selected claim and app**, not per person or name. Another claim yields another pseudonym.
- Registry action nullifiers exclude the AuthWit nonce, so a fresh authorization cannot bypass the one-use rule.
- Different applications receive different scoped IDs; do not publish claim selectors as a shared identifier.
- Returning a pseudonym from a private call does not publish it. If you store it publicly, that linkage becomes public.
- A claim attests historical ownership. It does not track ENS transfers or expiration.


## Private wallet labels (v0.7.0)

App uses `claim(namehash_hi, namehash_lo, secret, message_index, name_words: [Field; 9], name_length: u32)`. `encodeName` in `src/name-labels.mjs` packs up to 255 normalized UTF-8 bytes into nine 31-byte big-endian field words, zero-padded. Claim atomically stores owner-scoped NameNote chunks alongside the constrained ClaimNote. `listVerifiedNames(registry, owner)` reads private utility pages (`list_claims`, `list_name_chunks`), decodes and validates labels against the full ClaimNote namehash. Do not treat utility results or name metadata as a contract proof; call the constrained predicates above for authorization. The widget has no Ethereum/recovery dependency. Deploy portal, registry and ExampleApp together after this ABI change.
