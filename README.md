# NoirName

<img width="1200" height="300" alt="633938206-b157e37d-0e80-4d20-ad1e-165642476c61" src="https://github.com/user-attachments/assets/59c94c4a-5a66-41dc-8a38-2563dd1ea06d" />

### NoirName is a prototype that brings ENS ownership from Ethereum to private claims on Aztec, laying the groundwork for identity, donations, and DAO coordination.

## Local MVP

The local demo uses one built-in **Test Wallet**, disposable test funds, and local ENS fixtures. No browser wallet extension, public RPC or real funds are required. The Aztec local network uses simulated proofs. Linux x64 with Node.js 24 is the initial target; other platforms have not been verified for this workflow. Allow several minutes and sufficient memory for the networks and browser wallet to start.

```sh
npm ci --ignore-scripts
npm run local:networks
```

Keep that terminal open. In a second terminal:

```sh
npm run local:setup
npm run local:app
```

Open http://localhost:5173/app/. Click **Connect Wallet**, check the prefilled `alice.eth`, confirm **Send**, wait for the message to reach Aztec, then confirm **Claim**. Use **Return to site**, connect the Test Wallet in the widget, choose the name and confirm the ExampleApp transaction. The widget shows the transaction hash after the claim check succeeds. ExampleApp demonstrates a claim check; it does not grant access to an external service.

Alternatively, start at http://localhost:5173/try/: the four-step widget is the short flow for an existing claim. If there is no claim, **Verify a name** opens the longer five-step `/app/` flow; after creating the claim, return to the widget to complete the ExampleApp check. A wallet with existing names can also open the longer flow using **Verify a new name**.

The app can be stopped and restarted while the network terminal remains open. To reset the disposable chains, stop both processes with Ctrl+C, restart the networks and run setup again. A reset invalidates previous claims and recovery files. The app uses ports 5173, 8545 and 8080 by default. Set `L1_PORT` and/or `AZTEC_PORT` consistently for all three commands to change RPC ports. If setup reports a connection failure, check that the networks are ready and those ports are free. If a network was restarted, rerun setup before starting the app.

The recovery cards save or restore an encrypted snapshot of an unfinished process. Test Wallet keys are public development keys, unsuitable for real funds. Keep the app and RPC services on localhost.

The `4-widget` directory and `integrations/walletconnect` are earlier prototypes, not the local MVP entry point. The separate `start:wallet-test` mode tests external extensions and is not needed for this walkthrough.
