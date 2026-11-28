# WalletConnect prototype adapter

This adapter preserves the WalletConnect provider and QR setup from the v0.3 prototype. It is not connected to the current application. The package manifest records the original prototype dependencies, including its Aztec 5.2.1 dependencies; the main application uses 5.2.0. Integrating it requires handling connection cancellation, account and chain changes, and recovery state in the current app. Use a WalletConnect project ID and an optional public Ethereum RPC URL; do not embed private credentials in browser configuration.
