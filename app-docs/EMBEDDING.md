> Historical reference: the maintained technical documentation is in `5-mintlify-docs/`. This document may describe an earlier version or deployment.

# Widget — v0.7.2

One deployment serves `/` (landing), `/try/` (widget inside the landing), `/app/` (five-step proof creation), `/widget/` (standalone wallet widget), and `/embed.js` (external launcher). The two products share deployment contracts, **not a recovery vault, plaintext records, secrets or page memory**. App writes encrypted private notes to the Aztec wallet; the widget reads them through that wallet. Returning is a real navigation.

## Another website

```html
<script src="https://YOUR-NOIRNAME-DOMAIN/embed.js"
        data-noirname data-label="Use my name"></script>
```

Or mount explicitly:

```html
<div id="noirname-button"></div>
<script src="https://YOUR-NOIRNAME-DOMAIN/embed.js"></script>
<script>
  const launcher = NoirName.mount('#noirname-button', {label: 'Use my name'});
  // launcher.destroy();
</script>
```

The launcher derives the NoirName origin from its own script URL, appends the host page's origin as `site`, and opens `/widget/` in a top-level tab with `noopener noreferrer`. It never connects to a wallet on the host. Serve the script from the canonical NoirName domain. Configure that host site's HTTPS origin in **ALLOWED_RETURN_ORIGINS**, redeploy config and rebuild; an unknown requesting origin is rejected. Same-origin NoirName Try needs no allowlist entry. Allow NoirName in the host's script-src CSP. No iframe, wallet sharing or cross-origin callback is included.

## Flow

1. Connect **only Aztec**: select wallet, compare symbols, grant permissions and choose an account. Connection reads private notes; it sends no transaction.
2. Names and claim keys are read from private wallet notes. The first name is selected automatically. The browser normalizes and recomputes every label's ENS namehash against the authenticated ClaimNote before displaying it; malformed metadata is ignored. Continue opens confirmation.
3. Confirmation identifies the requesting site and fixed deployed ExampleApp, selected private name, actual disclosure, fees and transaction metadata. Explanations are in the step; Confirm requests the wallet directly. Success requires a mined receipt; rejection/error stays on Confirm.
4. Done shows the transaction hash. Choose another name rereads wallet notes.
5. An empty name list offers **Verify a name**; a populated list offers **Verify a new name**. Both navigate to **NoirName's own `/app`**, carrying a validated return URL.
6. App runs Ethereum → Name/Check → Send → Aztec/Claim → Verified. Optional Download and Upload cards stay below the process. Return to site navigates back to the initiating NoirName widget route; connect again as needed, and names are reread from the wallet. A bfcache return with an existing wallet connection also rereads notes.

## Contract and origin boundary

The target is always the configured ExampleApp. It proves **presence of a valid historical ENS claim**, not a site-specific named identity. It does not disclose a name, Ethereum address, recovery secret or claim selector to the host. Public Aztec metadata/fees are not hidden. Displaying a requesting origin does not bind the ExampleApp call to that origin; there is no arbitrary-contract selection or host success callback. Integrators need the contract integration described in INTEGRATION.md for their actual policies.

Registration never derives its domain from site/referrer/return parameters. Return targets accept only same-origin `/try` or `/widget` routes and explicitly configured HTTPS origins; credentials, unsafe protocols and fragments are rejected. The app defaults to its own Try. No secret or name is put into a URL.

The new private name metadata changes the registry ABI/bytecode. **Redeploy the registry, portal and ExampleApp together**; old v0.6 claims do not gain labels automatically. Included processed artifacts are rebuilt for Aztec 5.2.0, with verification keys and a source/artifact manifest. Public use still requires compatible deployed infrastructure and wallets; installing a launcher alone does not deploy contracts.
