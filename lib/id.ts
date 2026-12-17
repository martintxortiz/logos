const base62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeDisplayId(bytes: Uint8Array): string {
  let value = BigInt(0);
  const base = BigInt(62);
  const byteShift = BigInt(8);
  for (const byte of bytes) value = (value << byteShift) | BigInt(byte);
  const chars = new Array<string>(22);
  for (let i = 21; i >= 0; i--) {
    chars[i] = base62[Number(value % base)];
    value /= base;
  }
  return `id_${chars.join("")}`;
}

export function formatDisplayId(value: string): string {
  if (!uuidPattern.test(value)) return value;
  const hex = value.replace(/-/g, "");
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return encodeDisplayId(bytes);
}
