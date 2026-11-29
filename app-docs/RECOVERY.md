> Historical reference: the maintained technical documentation is in `5-mintlify-docs/`. This document may describe an earlier version or deployment.

# Recovery — v0.7.2

Recovery lives only in the **Download** and **Upload** cards below the process of `/app`, outside the five main steps. The widget has no recovery controls or Ethereum connection. Download becomes available after a successful name/ownership check; Upload is available from the first screen, including drag and drop of one JSON file up to 1 MB.

## Download

Download captures a snapshot of the records **at the click**, requests the wallet signature directly using the explanation already shown in Download, then immediately downloads `noirname-recovery.json`. The original Ethereum EOA signs a structured message with origin, chain, deployment, wallet and random key ID. Repeated downloads reuse the key in the same session, with no extra signature. The Download card records the saved step and marks the snapshot outdated when the active record advances. There are no automatic downloads. Download is optional; there is no Download/Skip wizard step.

After opting in, the browser updates an encrypted local cache after send/claim. That cache is separate from the downloaded snapshot. Without a backup, secrets remain only in the tab; reload or closing can lose them.

## Upload

The Upload card displays file selected → Ethereum connection → signature/unlock → decrypt/check. Validation/decryption and Ethereum recovery scans happen before committing the imported data. Multiple records produce a name picker. When another process is active, a confirmation identifies both names and steps; cancellation keeps the existing process and storage unchanged. Errors never clear the active record.

Prepared records resume at **Send**. Recorded Ethereum transactions resume at **Connect Aztec & claim**. Claimed flags also resume there: the connected wallet is authoritative and must be checked. Claims found in that wallet skip duplicate claim submission.

A file downloaded before Send can rediscover a transaction sent later: the app scans NameBridged events from the saved check block through the latest Ethereum block, verifies the namehash/secretHash/receipt and restores message index and hash. Pending blocks are checked when the RPC supports full transaction objects. A file cannot guarantee discovery of an unmined transaction hidden by a remote RPC; wait for mining and upload/retry before submitting again. No manual transaction hash field remains.

## Format and wallet compatibility

Format v2: public format/version/method, random 32-byte key ID, NoirName origin, Ethereum chain ID, deployment and Ethereum address; authenticated header, random 12-byte IV and AES-256-GCM ciphertext. A verified canonical 65-byte EOA personal_sign signature supplies HKDF-SHA-256 key material. The AES key is non-extractable and stays in memory. The raw signature and decryption key are never saved in the JSON/localStorage or sent to a backend. Names and claim secrets are encrypted. Anyone with the recovery signature can decrypt that file: keep it private.

Use the same Ethereum EOA with reproducible signatures for the same message. Smart-contract/threshold wallets and nondeterministic signatures are unsupported. Wrong account/origin/deployment is rejected before signing; no plaintext fallback exists. Password-based v1 files require the previous application version. Wallet-signed v2 files also remain bound to their original deployment; redeployment does not migrate claims or recovery files.

The App uses **Use wallet extension**, including local mode. Public mode uses an external Ethereum wallet. Localhost and 127.0.0.1 are distinct recovery origins. The isolated `start:wallet-test` flow is unchanged.
