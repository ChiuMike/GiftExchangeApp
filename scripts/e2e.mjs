// npm run test:e2e [-- <playwright args>] [--browser=chrome|webkit]
//
// Runs the chrome and the webkit e2e tests at the same time. Each browser gets its own emulators and its own
// dev server (e2e/sets.ts), so tests that clear every account or sweep every room cannot reach the other
// browser's data. Inside a browser the tests run one at a time.
//
// For each browser: firebase emulators:exec starts that browser's emulators and runs this file again with
// --inner, which starts Playwright for that one browser. No shell is used, so arguments such as -g "two words"
// arrive unchanged.
import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { createInterface } from 'node:readline';

const BROWSERS = { chrome: [], webkit: ['--config', 'firebase.webkit.json'] }; // extra firebase arguments
const FIREBASE = 'node_modules/firebase-tools/lib/bin/firebase.js';
const PLAYWRIGHT = 'node_modules/@playwright/test/cli.js';

if (process.argv[2] === '--inner') {
  const browser = process.env.E2E_BROWSER;
  const args = JSON.parse(process.env.E2E_ARGS ?? '[]');
  const child = spawn(process.execPath, [PLAYWRIGHT, 'test', `--project=${browser}`, ...args], { stdio: 'inherit' });
  // Ctrl+C reaches Playwright too, and it closes its browsers and its dev server. This process waits for
  // that instead of dying first: the runner finds what is left by walking parent to child.
  process.on('SIGINT', () => {});
  child.on('exit', (code) => process.exit(code ?? 1));
} else {
  await main(process.argv.slice(2));
}

async function main(argv) {
  const chosen = argv.filter((a) => a.startsWith('--browser=')).map((a) => a.slice('--browser='.length));
  const args = argv.filter((a) => !a.startsWith('--browser='));
  const unknown = chosen.filter((name) => !Object.hasOwn(BROWSERS, name));
  if (unknown.length > 0) {
    console.error(`unknown browser: ${unknown.join(', ')} (use ${Object.keys(BROWSERS).join(' or ')})`);
    process.exit(1);
  }
  const names = chosen.length > 0 ? Object.keys(BROWSERS).filter((n) => chosen.includes(n)) : Object.keys(BROWSERS);

  // Role-play screenshots are written under test-results/ by the tests themselves; no Playwright run empties
  // that folder any more, so it is emptied here, once.
  rmSync('test-results', { recursive: true, force: true });

  const started = Date.now();
  const children = new Map();
  const runs = names.map((name) => run(name, args, children));

  // Stopped by hand: whatever is still alive is killed, so no port stays taken, and the run never counts
  // as passed (firebase can exit 0 after shutting down cleanly on Ctrl+C).
  let interrupted = false;
  const stop = () => {
    for (const child of children.values()) killTree(child);
    console.error('\ninterrupted');
    process.exit(130);
  };
  // Ctrl+C reaches the children too and they shut their emulators down themselves: they get 10 seconds.
  // A second Ctrl+C does not wait.
  process.on('SIGINT', () => {
    if (interrupted) stop();
    interrupted = true;
    setTimeout(stop, 10_000).unref();
  });
  process.on('SIGTERM', stop);
  process.on('SIGHUP', stop);

  const results = await Promise.all(runs);
  if (interrupted) stop();
  console.log('');
  for (const r of results) console.log(`[${r.name}] ${r.code === 0 ? 'passed' : `FAILED (exit ${r.code})`} in ${minutes(r.ms)}`);
  console.log(`total ${minutes(Date.now() - started)}`);
  process.exit(results.every((r) => r.code === 0) ? 0 : 1);
}

function run(name, args, children) {
  const began = Date.now();
  const child = spawn(
    process.execPath,
    [FIREBASE, 'emulators:exec', '--only', 'auth,database', '--project', 'demo-gift-auction', ...BROWSERS[name],
      'node scripts/e2e.mjs --inner'],
    { env: { ...process.env, E2E_BROWSER: name, E2E_ARGS: JSON.stringify(args) }, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  children.set(name, child);
  for (const [stream, out] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    createInterface({ input: stream }).on('line', (line) => out.write(`[${name}] ${line}\n`));
  }
  return new Promise((resolve) => {
    child.on('error', (e) => { console.error(`[${name}] ${e.message}`); resolve({ name, code: 1, ms: Date.now() - began }); });
    child.on('close', (code) => { children.delete(name); resolve({ name, code: code ?? 1, ms: Date.now() - began }); });
  });
}

function killTree(child) {
  if (child.pid === undefined) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill('SIGTERM');
}

function minutes(ms) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}
