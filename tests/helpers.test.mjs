import { test, after } from 'node:test';
import assert from 'node:assert/strict';

// Force the portable synchronous WASM backend, so tests need no native bb installation.
globalThis.self = globalThis;
const { BarretenbergSync, BackendType } = await import('@aztec/bb.js');
await BarretenbergSync.initSingleton({ backend: BackendType.Wasm });
const { Fr } = await import('@aztec/foundation/curves/bn254');
const { poseidon2Hash } = await import('@aztec/foundation/crypto/poseidon');
const { splitNamehash, portalContent, buildAllowlist, claimCapsule, deriveClaimKey } = await import('../src/claims.mjs');
after(() => { BarretenbergSync.destroySingleton(); delete globalThis.self; });

const hash = '0x0000000000000000000000000000000100000000000000000000000000000002';
const address = n => ({ toField: () => new Fr(n) });

test('full bytes32 encoding matches the Solidity ABI + SHA-256 >> 8 vector', () => {
  assert.deepEqual(splitNamehash(hash), [1n, 2n]);
  assert.equal(portalContent(hash), '0x007cfca024f07b2d95f7eec4c82c3e5bf498b31a7936346eb2ab64611ae921d0');
  assert.deepEqual(splitNamehash('0x' + 'ff'.repeat(32)), [(1n << 128n) - 1n, (1n << 128n) - 1n]);
  assert.throws(() => splitNamehash('0x12'));
});

test('ordered Merkle paths reconstruct the committed allowlist root', async () => {
  const other = '0x' + 'ff'.repeat(32);
  const tree = await buildAllowlist([hash, other]);
  for (const [index, name] of [hash, other].entries()) {
    const [hi, lo] = splitNamehash(name);
    const proof = tree.proof(index);
    let value = await poseidon2Hash([new Fr(0x4e4f49524e414d455f4c4541465f5631n), new Fr(hi), new Fr(lo)]);
    for (let level = 0; level < 8; level++) {
      const children = ((index >> level) & 1) === 0 ? [value, proof.siblings[level]] : [proof.siblings[level], value];
      value = await poseidon2Hash([new Fr(0x4e4f49524e414d455f4252414e43485f5631n), ...children]);
    }
    assert.equal(value.toString(), tree.root.toString());
  }
  assert.throws(() => tree.proof(2));
  await assert.rejects(buildAllowlist([]));
});

test('capsules are scoped by app and carry all 10 serialized witness fields', async () => {
  const common = { registry: address(1), owner: address(2), scope: new Fr(3), nonce: new Fr(4), key: new Fr(5) };
  const first = await claimCapsule({ ...common, app: address(6) });
  const second = await claimCapsule({ ...common, app: address(7) });
  assert.equal(first.data.length, 10);
  assert.notEqual(first.storageSlot.toString(), second.storageSlot.toString());
  assert.equal(first.scope, common.owner);
});

test('claim selectors differ between independently consumable L1 messages', async () => {
  const first = await deriveClaimKey(new Fr(99), 1, hash);
  const second = await deriveClaimKey(new Fr(99), 2, hash);
  assert.notEqual(first.toString(), second.toString());
});
