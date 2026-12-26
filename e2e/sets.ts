// The e2e run gives each browser its own "set": a dev server, a database emulator and an auth emulator.
// So chrome and webkit can run at the same time without touching each other's rooms and accounts.
// Set 1 is also what `npm run dev` + `npm run emulators` use.
export type BrowserName = 'chrome' | 'webkit';

export interface EmulatorSet { web: number; database: number; auth: number }

export const SETS: Record<BrowserName, EmulatorSet> = {
  chrome: { web: 5173, database: 9000, auth: 9099 },
  webkit: { web: 5174, database: 9001, auth: 9098 },
};

export function baseUrlOf(set: EmulatorSet): string {
  return `http://127.0.0.1:${set.web}/GiftExchangeApp/`;
}
