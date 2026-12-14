#!/usr/bin/env node
// log-watcher: stream Cloudflare Pages logs, save them, and alert on attacks.
//
// Cloudflare Pages only streams logs live; it does not keep them. This tool
// keeps a local copy (logs/YYYY-MM-DD.ndjson) and prints alerts as they happen.
//
// Usage:
//   node watch.mjs --project <pages-project-name>   # runs wrangler for you
//   wrangler pages deployment tail --project-name <name> --format json | node watch.mjs --stdin
//   npm run demo                                      # replay sample data, no Cloudflare needed
//
// Requires: Node 20+, and for live mode `npx wrangler login` done once.
import { spawn } from 'node:child_process';
import { mkdirSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJsonSplitter, normalize } from './parse.mjs';
import { createDetector } from './rules.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const LOG_DIR = join(HERE, 'logs'); // git-ignored: real logs contain IP addresses
const COLORS = { high: '\x1b[31m', medium: '\x1b[33m', low: '\x1b[36m', reset: '\x1b[0m' };

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i > -1 ? args[i + 1] : undefined;
};
const useStdin = args.includes('--stdin');
const project = flag('--project') || process.env.PAGES_PROJECT;
const quiet = args.includes('--quiet');

if (!useStdin && !project) {
  console.error('Usage: node watch.mjs --project <pages-project-name>   (or pipe tail output with --stdin)');
  process.exit(1);
}

mkdirSync(LOG_DIR, { recursive: true });
const detect = createDetector();
const stats = { requests: 0, alerts: 0 };

function day(ts) { return new Date(ts).toISOString().slice(0, 10); }

function onObject(raw) {
  const rec = normalize(raw);
  stats.requests++;
  appendFileSync(join(LOG_DIR, `${day(rec.ts)}.ndjson`), `${JSON.stringify(rec)}\n`);
  if (!quiet) {
    const t = new Date(rec.ts).toLocaleTimeString();
    console.log(`${t}  ${String(rec.status).padEnd(3)}  ${rec.method.padEnd(6)} ${rec.path}${rec.security_type ? `  [${rec.security_type}]` : ''}`);
  }
  for (const a of detect(rec)) {
    stats.alerts++;
    appendFileSync(join(LOG_DIR, `${day(a.ts)}.alerts.ndjson`), `${JSON.stringify(a)}\n`);
    console.log(`${COLORS[a.severity] || ''}ALERT [${a.severity.toUpperCase()}] ${a.rule}: ${a.message}${COLORS.reset}`);
  }
}

const push = createJsonSplitter(onObject);
const finish = () => {
  console.log(`\nDone. ${stats.requests} requests saved to ${LOG_DIR}, ${stats.alerts} alerts.`);
  process.exit(0);
};

if (useStdin) {
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', push);
  process.stdin.on('end', finish);
} else {
  console.log(`Watching Cloudflare Pages project "${project}" (Ctrl+C to stop)…`);
  // Arguments are passed as an array (no shell), so the project name cannot inject commands.
  if (!/^[a-z0-9][a-z0-9-]{0,57}$/.test(project)) {
    console.error('Project names are lowercase letters, numbers and dashes.');
    process.exit(1);
  }
  const child = spawn('npx', ['wrangler', 'pages', 'deployment', 'tail', '--project-name', project, '--format', 'json'],
    { stdio: ['ignore', 'pipe', 'inherit'] });
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', push);
  child.on('exit', finish);
  process.on('SIGINT', () => child.kill('SIGINT'));
}
