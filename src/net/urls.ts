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

// Which emulators a dev server talks to. The e2e run starts a second set on other ports, so each browser
// has its own; nothing set means the usual ones.
export function emulatorPorts(
  env: { VITE_EMULATOR_DB_PORT?: string; VITE_EMULATOR_AUTH_PORT?: string },
): { database: number; auth: number } {
  return { database: port(env.VITE_EMULATOR_DB_PORT, 9000), auth: port(env.VITE_EMULATOR_AUTH_PORT, 9099) };
}

function port(value: string | undefined, fallback: number): number {
  if (value === undefined || !/^\d+$/.test(value)) return fallback;
  const n = Number(value);
  return n >= 1 && n <= 65535 ? n : fallback;
}
