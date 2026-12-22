<img width="2172" height="724" alt="NoirName in a bold black frame" src="https://github.com/user-attachments/assets/20abb6e9-7475-4c9c-bb2d-391faf72ec93" />

# NoirName

NoirName connects ENS ownership on Ethereum to a reusable private claim on Aztec. It lets an Aztec application check a user's claim without asking them to repeat the Ethereum ownership transaction.

The Ethereum portal checks control of an ENS name and sends a message to Aztec. The user then claims it through an Aztec wallet. A widget and a small example application demonstrate how that claim can be used.

A claim records control **at the time of the Ethereum transaction**. It does not automatically follow a name's transfer, expiration, or revocation. The Ethereum transaction is public: the sender, namehash, and bridge information can be observed, and a namehash can be matched against guesses.

## Project status

NoirName is a **local MVP**. It includes the Ethereum portal, Aztec registry, frontend, widget, and ExampleApp. The documented local flow uses disposable networks and test accounts.

- **ENS:** ownership checks are implemented for ENS Registry records and wrapped names.
- **Wallets:** code for external Ethereum and Aztec wallets exists, but real extension acceptance has not been established by the supplied reports. WalletConnect is a separate prototype and is not integrated into the current app.
- **Public deployment:** deployment scripts exist, but a funded public deployment and production proving have not been established by the supplied reports. The remote profile targets a historical Aztec Alpha 5.2.0 snapshot; compatibility with the current network must be verified.
- **Security and testing:** local end-to-end tests use simulated Aztec proofs. No cryptographic audit is claimed. See [testing](5-mintlify-docs/code.mdx#testing-and-verification) and [privacy and limitations](5-mintlify-docs/privacy.mdx).

## How you can use it

NoirName is open source under the [MIT License](LICENSE), so you can use, modify, and integrate it into your own projects while keeping the required license notice.

If your application needs private ENS verification on Aztec, the registry and ExampleApp provide a starting point for an integration. The project can be adapted to your application's requirements, although the current MVP still needs integration work and public-network validation before production use.

- [Contract integration](5-mintlify-docs/code.mdx#integrate-an-aztec-contract) explains how an Aztec application can check claims.
- [Widget and embedding](5-mintlify-docs/embedding.mdx) shows how to open the current example widget from another site.
- [Local development](5-mintlify-docs/local-development.mdx) and [public deployment](5-mintlify-docs/deployment.mdx) cover setup and deployment prerequisites.
- [Contributing](5-mintlify-docs/guides/index.mdx) describes the repository and how to contribute improvements.

## Run locally

The supported tested target is **Linux x64 with Node.js 24**. Other operating systems have not been validated for this workflow. No real funds or browser wallet extension are needed.

### 1. Install and start the local networks

```bash
git clone https://github.com/no-hive/noirname.git
cd noirname
npm ci --ignore-scripts
npm run local:networks
```

Leave this terminal running. It starts disposable Ethereum (Anvil) and Aztec 5.2.0 networks.

### 2. Deploy the contracts and start the app

Open a second terminal in the repository:

```bash
npm run local:setup
npm run local:app
```

Setup deploys local ENS fixtures, the Ethereum portal, the Aztec registry, and ExampleApp, then generates the configuration and artifacts used by the frontend.

### 3. Try the flow

Open [http://localhost:5173/try/](http://localhost:5173/try/) and connect **Test Wallet**. It represents separate local Ethereum and Aztec test accounts. Use the prefilled `alice.eth` test name to check ownership, send the local Ethereum transaction, and claim the message on Aztec. Return to the widget to use the claim with ExampleApp.

### What you get

- A local Ethereum network with test ENS names, including `alice.eth` and `wrapped.eth`.
- A local Aztec network, NoirName contracts, and a test wallet with test funds.
- The NoirName frontend, a standalone widget, and an example Aztec application.
- A way to explore claim creation, recovery, and reuse without real funds.

ExampleApp demonstrates a claim check; it is not a complete login or access-control service. Local Aztec uses simulated proofs, so this setup does not demonstrate production proving.

Stop both processes with `Ctrl+C`. Local networks are disposable: restarting them removes their contracts and claims, and recovery files tied to the old deployment will no longer apply. Run setup again for the new networks. Never use the public local test keys with real funds.

For ports, troubleshooting, and development details, see [local development](5-mintlify-docs/local-development.mdx). For public deployment prerequisites and limitations, see [deployment](5-mintlify-docs/deployment.mdx).

[Documentation](5-mintlify-docs/index.mdx) · [Contract integration](5-mintlify-docs/code.mdx#integrate-an-aztec-contract) · [License](LICENSE)
