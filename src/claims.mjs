import { Fr } from '@aztec/foundation/curves/bn254';
import { poseidon2Hash } from '@aztec/foundation/crypto/poseidon';
import { Capsule } from '@aztec/stdlib/tx';
import { encodeFunctionData, parseAbi, sha256, toHex } from 'viem';

const D = {
  claim: 0x4e4f49524e414d455f434c41494d5f5631n,
  leaf: 0x4e4f49524e414d455f4c4541465f5631n,
  branch: 0x4e4f49524e414d455f4252414e43485f5631n,
  witness: 0x4e4f49524e414d455f5749544e4553535f5631n,
};
export const TREE_DEPTH = 8;

export function splitNamehash(namehash) {
  if (!/^0x[0-9a-f]{64}$/i.test(namehash)) throw new Error('Expected a full bytes32 ENS namehash');
  const value = BigInt(namehash);
  return [value >> 128n, value & ((1n << 128n) - 1n)];
}

export function portalContent(namehash) {
  splitNamehash(namehash);
  const data = encodeFunctionData({
    abi: parseAbi(['function mint_to_private(bytes32)']),
    functionName: 'mint_to_private', args: [namehash],
  });
  return toHex(BigInt(sha256(data)) >> 8n, { size: 32 });
}

export async function deriveClaimKey(secret, messageIndex, namehash) {
  const [hi, lo] = splitNamehash(namehash);
  return poseidon2Hash([new Fr(D.claim), secret, new Fr(BigInt(messageIndex)), new Fr(hi), new Fr(lo)]);
}

export async function witnessSlot(appAddress, actionScope, authwitNonce) {
  return poseidon2Hash([new Fr(D.witness), appAddress.toField(), actionScope, authwitNonce]);
}

/** Complete a 256-leaf ordered tree. Only padding leaves are zero; real leaves are domain-separated namehashes. */
export async function buildAllowlist(namehashes) {
  if (!Array.isArray(namehashes) || namehashes.length < 1 || namehashes.length > 256) {
    throw new Error('Expected 1 to 256 namehashes');
  }
  const leaves = await Promise.all(namehashes.map(async hash => {
    const [hi, lo] = splitNamehash(hash);
    return poseidon2Hash([new Fr(D.leaf), new Fr(hi), new Fr(lo)]);
  }));
  while (leaves.length < 256) leaves.push(Fr.ZERO);
  const levels = [leaves];
  for (let height = 0; height < TREE_DEPTH; height++) {
    const row = levels[height];
    const parents = [];
    for (let i = 0; i < row.length; i += 2) {
      parents.push(await poseidon2Hash([new Fr(D.branch), row[i], row[i + 1]]));
    }
    levels.push(parents);
  }
  return {
    root: levels[TREE_DEPTH][0],
    proof(index) {
      if (!Number.isInteger(index) || index < 0 || index >= namehashes.length) throw new Error('Invalid member index');
      const siblings = [];
      let position = index;
      for (let level = 0; level < TREE_DEPTH; level++) {
        siblings.push(levels[level][position ^ 1]);
        position >>= 1;
      }
      return { leafIndex: index, siblings };
    },
  };
}

/** Build wallet-only capsule data. Never publish this object or forward it through a dApp backend. */
export async function claimCapsule({ registry, owner, app, scope, nonce, key, proof }) {
  const index = proof?.leafIndex ?? 0;
  const siblings = proof?.siblings ?? Array.from({ length: TREE_DEPTH }, () => Fr.ZERO);
  if (!Number.isInteger(index) || index < 0 || index > 255 || siblings.length !== TREE_DEPTH) {
    throw new Error('Invalid claim witness');
  }
  return new Capsule(registry, await witnessSlot(app, scope, nonce), [key, new Fr(index), ...siblings], owner);
}
