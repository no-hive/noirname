// Vite hard-codes false for every production build, even when the flag is set.
if(__NOIRNAME_WALLET_TEST_MODE__)await import('./wallet-test-ui.mjs');
else await import('./ui.mjs');
