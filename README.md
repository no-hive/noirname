# NoirName

Requires Node.js 24 and a supported local environment (Linux x64 is the tested target).

```sh
npm ci --ignore-scripts
npm run local:networks
```

Keep the networks running. In a second terminal:

```sh
npm run local:setup
npm run local:app
```

Open http://localhost:5173/try/ and click **Connect Wallet**. The demo uses local test funds and needs no wallet extension. Stop both processes with Ctrl+C.

Technical documentation: [Mintlify docs](5-mintlify-docs/index.mdx).
