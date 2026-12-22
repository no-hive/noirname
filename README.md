<img width="2172" height="724" alt="NoirName in a bold black frame" src="https://github.com/user-attachments/assets/20abb6e9-7475-4c9c-bb2d-391faf72ec93" />

# NoirName

NoirName connects ENS ownership on Ethereum to a reusable private claim on Aztec. It lets an Aztec application check a user's claim without asking them to repeat the Ethereum ownership transaction.

The Ethereum portal checks control of an ENS name and sends a message to Aztec. The user then claims it through an Aztec wallet. A widget and a small example application demonstrate how that claim can be used.

A claim records control **at the time of the Ethereum transaction**. It does not automatically follow a name's transfer, expiration, or revocation. The Ethereum transaction is public: the sender, namehash, and bridge information can be observed, and a namehash can be matched against guesses.

## Run locally

Requires Node.js 24. Linux x64 is the tested environment.

```sh
npm ci --ignore-scripts
npm run local:networks
```

Keep the networks running and use a second terminal:

```sh
npm run local:setup
npm run local:app
```

Open http://localhost:5173/try/. The local Test Wallet uses test funds and needs no browser extension. Stop both processes with Ctrl+C. The networks are disposable; after restarting them, run `npm run local:setup` again.

## Work on the project

The [Mintlify documentation](5-mintlify-docs/index.mdx) describes the concept, architecture, flows, privacy and contract integration.

- `src/`, `app/`, `try/`, `widget/`: browser code and entry points.
- `1-ethereum-contracts/`: Ethereum contracts and Foundry tests.
- `2-aztec-net-contracts/`: Aztec contracts and tests.
- `scripts/`: local networks, deployment and build scripts.
- `2-aztec-net-contracts/example/src/main.nr` and `src/claims.mjs`: starting points for application integration.

Run `npm run test:unit` and `npm run test:flow` for JavaScript checks, and `npm run build` for a production build. Contract tests require Foundry 1.5.1 and the Aztec 5.2.0 toolchain (including Noir 1.0.0-beta.25 and `nc`): run `forge test` in `1-ethereum-contracts` and `npm run test:aztec` from the repository root. The latter starts the required TXE oracle.

## Remote deployment

The remote scripts target a historical Aztec 5.2.0 Alpha profile. Public deployment, real proof generation and external wallet support have not been verified. Expect to update the network configuration, dependencies and artifacts before deploying; review and test the contracts and complete flow for your use.

Copy `.env.example` to `.env` and configure compatible RPC endpoints, an HTTPS site origin and funded deployment accounts. Run `npm run check:network`, then `npm run deploy` and `npm run build:public`. The build is written to `dist/`; hosting header examples are in `deploy/nginx.conf.example` and `public/_headers`. Public RPC settings are sent to browsers, so do not put private credentials in them. Failed deployment attempts leave progress in `deployments/` and must be inspected before retrying.
