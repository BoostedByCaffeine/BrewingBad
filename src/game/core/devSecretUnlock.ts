import { INGREDIENTS } from '../data/ingredients';
import type { CompanionId, PantryInventory, SaveDataV1 } from '../types';

const SECRET_SALT = 'brba:v2:dev-salt:';
const SECRET_UNLOCK_LENGTH = 10;
// Precomputed salted SHA-256 digest of the studio QA unlock passcode (no plaintext stored in source)
const SECRET_UNLOCK_DIGEST =
  'a50b41b8d16e3b0c088e7a40c04b7a4d5fbd688cee201fb02374bb5cf8eba13c';

const ALL_COMPANIONS: CompanionId[] = [
  'cartel_tortoise',
  'junkyard_cat',
  'coyote_pup',
  'pixelilo',
  'lilo_3d',
];

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(val: number, shift: number): number {
  return (val >>> shift) | (val << (32 - shift));
}

/**
 * Synchronous pure-TypeScript SHA-256 hex digest (ASCII/UTF-8 safe, zero external dependencies).
 */
export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 9 + 63) >> 6) << 6);
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;

  const view = new DataView(buf.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Checks whether the trailing characters of a rolling alphanumeric buffer
 * match the salted SHA-256 digest of the developer unlock passcode.
 */
export function isSecretUnlockCodeMatch(rollingBuffer: string): boolean {
  const normalized = rollingBuffer.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.length < SECRET_UNLOCK_LENGTH) return false;
  const candidate = normalized.slice(-SECRET_UNLOCK_LENGTH);
  const digest = sha256Hex(`${SECRET_SALT}${candidate}`);
  return timingSafeHexEqual(digest, SECRET_UNLOCK_DIGEST);
}

/**
 * Applies the full QA developer sandbox unlock atomically onto a save object:
 * - Unlocks all playable stages (Stages 1-4) + Freeplay
 * - Sets Turf Dominance to 100% across all playable stages
 * - Unlocks all Part 1 & Part 2 ingredients/gear and fills every slot to maxStock
 * - Activates all 5 RV companions
 * - Ensures at least $5,000 cash on hand
 */
export function applyDevFullUnlock(save: SaveDataV1): SaveDataV1 {
  const nextInventory: PantryInventory = { ...save.inventory };
  const unlockedSet = new Set<string>(save.unlockedItems);

  for (const item of INGREDIENTS) {
    if (item.unlockPart <= 2 && item.id !== 'stevia_packets') {
      const invKey = item.id as keyof PantryInventory;
      unlockedSet.add(item.id);
      nextInventory[invKey] = item.maxStock;
    }
  }

  return {
    ...save,
    cash: Math.max(save.cash, 5000),
    highestUnlockedStage: Math.max(save.highestUnlockedStage, 4),
    freeplayMode: true,
    part1Completed: true,
    part2Completed: true,
    tutorialCompleted: true,
    usedDevTools: true,
    turfByStage: {
      ...save.turfByStage,
      1: 100,
      2: 100,
      3: 100,
      4: 100,
    },
    inventory: nextInventory,
    unlockedItems: Array.from(unlockedSet),
    companions: [...ALL_COMPANIONS],
  };
}
