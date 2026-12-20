// Test-only: nothing in the app imports this. buttonScan.test.ts runs it over every .tsx file in src.

// A <button …> opening tag, which may span lines; the `>` of an arrow function (`=>`) does not end it.
const OPENING_TAG = /<button\b(?:=>|[^>])*>/g;

// The opening tags in source that have no data-press attribute (style guide §3: every button presses).
export function buttonsWithoutPress(source: string): string[] {
  return (source.match(OPENING_TAG) ?? []).filter((tag) => !/\bdata-press=/.test(tag));
}
