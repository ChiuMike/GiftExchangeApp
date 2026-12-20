const hex = (b: number) => b.toString(16).padStart(2, '0');

// UUID v4 from crypto.getRandomValues (randomUUID needs a secure context, which a LAN http page is not).
export function newId(
  getRandomValues: (a: Uint8Array) => Uint8Array = (a) => crypto.getRandomValues(a as Uint8Array<ArrayBuffer>),
): string {
  const b = getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, hex).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
