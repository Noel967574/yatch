import { createHash } from 'node:crypto';
import { db, getContent, setContent } from './db.js';

export const bitcoinPayment = {
  currency: 'BTC',
  network: 'Bitcoin',
  address: 'bc1qwskm9rat37v7e5x524dhrmc6wphvm9kg6u4nm7'
};

const PAYMENT_CONTENT_KEY = 'bitcoinPayment';
const BASE58_ADDRESS = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/;
const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH32_GENERATORS = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
const BASE58_CHARSET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function doubleSha256(value) {
  const firstHash = createHash('sha256').update(value).digest();
  return createHash('sha256').update(firstHash).digest();
}

function isValidBase58Address(address) {
  if (!BASE58_ADDRESS.test(address)) return false;
  let value = 0n;
  for (const character of address) {
    const digit = BASE58_CHARSET.indexOf(character);
    if (digit < 0) return false;
    value = value * 58n + BigInt(digit);
  }
  let hex = value.toString(16);
  if (hex.length % 2) hex = `0${hex}`;
  const leadingZeroes = address.match(/^1*/)[0].length;
  const decoded = Buffer.concat([Buffer.alloc(leadingZeroes), Buffer.from(hex, 'hex')]);
  if (decoded.length !== 25) return false;
  const payload = decoded.subarray(0, 21);
  if (payload[0] !== 0x00 && payload[0] !== 0x05) return false;
  return doubleSha256(payload).subarray(0, 4).equals(decoded.subarray(21));
}

function bech32Polymod(values) {
  let checksum = 1;
  for (const value of values) {
    const top = checksum >>> 25;
    checksum = ((checksum & 0x1ffffff) << 5) ^ value;
    for (let bit = 0; bit < BECH32_GENERATORS.length; bit += 1) {
      if ((top >>> bit) & 1) checksum ^= BECH32_GENERATORS[bit];
    }
  }
  return checksum >>> 0;
}

function convertBits(words) {
  let accumulator = 0;
  let bits = 0;
  const bytes = [];
  for (const word of words) {
    if (word < 0 || word > 31) return null;
    accumulator = (accumulator << 5) | word;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((accumulator >>> bits) & 255);
    }
  }
  if (bits >= 5 || ((accumulator << (8 - bits)) & 255) !== 0) return null;
  return bytes;
}

function isValidBech32Address(address) {
  if (address.length < 14 || address.length > 90) return false;
  if (/[a-z]/.test(address) && /[A-Z]/.test(address)) return false;
  const normalized = address.toLowerCase();
  const separator = normalized.lastIndexOf('1');
  if (separator !== 2 || normalized.slice(0, separator) !== 'bc') return false;
  const data = [...normalized.slice(separator + 1)].map((character) => BECH32_CHARSET.indexOf(character));
  if (data.length < 7 || data.some((value) => value < 0)) return false;
  const payload = data.slice(0, -6);
  const witnessVersion = payload[0];
  if (witnessVersion > 16) return false;
  const hrp = [3, 3, 0, 2, 3];
  const checksum = bech32Polymod([...hrp, ...data]);
  if (witnessVersion === 0 ? checksum !== 1 : checksum !== 0x2bc830a3) return false;
  const witnessProgram = convertBits(payload.slice(1));
  if (!witnessProgram || witnessProgram.length < 2 || witnessProgram.length > 40) return false;
  if (witnessVersion === 0) return witnessProgram.length === 20 || witnessProgram.length === 32;
  return witnessVersion !== 1 || witnessProgram.length === 32;
}

export function isBitcoinAddress(address) {
  if (typeof address !== 'string') return false;
  const value = address.trim();
  return isValidBase58Address(value) || isValidBech32Address(value);
}

export function getBitcoinPayment() {
  const saved = getContent(PAYMENT_CONTENT_KEY);
  return { ...bitcoinPayment, ...(saved?.address ? { address: saved.address } : {}) };
}

export function saveBitcoinPaymentAddress(address) {
  if (!isBitcoinAddress(address)) throw new TypeError('Enter a Bitcoin mainnet address in a supported format.');
  setContent(PAYMENT_CONTENT_KEY, { address: address.trim() });
  return getBitcoinPayment();
}

export function backfillBitcoinOrderAddresses() {
  db.prepare(`
    UPDATE orders
    SET payment_address = ?
    WHERE payment_method = 'bitcoin' AND (payment_address IS NULL OR payment_address = '')
  `).run(getBitcoinPayment().address);
}
