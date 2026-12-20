export function emulatorHost(loc: { hostname: string }): string {
  return loc.hostname;
}

export function joinUrl(code: string, loc: { origin: string }, base: string): string {
  return `${loc.origin}${base}?room=${code}`;
}

export function hostUrl(code: string, loc: { origin: string }, base: string): string {
  return `${joinUrl(code, loc, base)}&role=host`;
}

export function takeoverUrl(code: string, hostKey: string, loc: { origin: string }, base: string): string {
  return `${joinUrl(code, loc, base)}&hostKey=${hostKey}`;
}
