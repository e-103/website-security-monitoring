#!/usr/bin/env node
// Export security events from the website's D1 database to a Markdown evidence file.
//
// Live database (needs `npx wrangler login` once; run from THIS folder):
//   node export.mjs --db yumyum-db --hours 2 --out ../../evidence/logs/ir001-prod-security-events.md \
//     --title "IR-001: Production security events" --env "Production (live site)"
//
// From a saved JSON file of rows (used for local test exports):
//   node export.mjs --input rows.json --out ../../evidence/logs/x.md --title "..." --env "..."
//
// The SQL uses only a number computed here, never user text, so it can't be injected.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { toMarkdown } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : d; };

const out = opt('--out');
if (!out) { console.error('Missing --out <file.md>'); process.exit(1); }

let rows;
if (opt('--input')) {
  rows = JSON.parse(readFileSync(opt('--input'), 'utf8'));
} else {
  const db = opt('--db', 'yumyum-db');
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(db)) { console.error('Bad database name'); process.exit(1); }
  const hours = Math.min(Math.max(Number(opt('--hours', '24')) || 24, 1), 720);
  const since = Date.now() - hours * 3600 * 1000;
  const sql = `SELECT id, ts, type, severity, ip, method, path, status, role, user_agent, detail FROM security_events WHERE ts > ${Math.floor(since)} ORDER BY ts`;
  console.log(`Reading security_events from "${db}" (last ${hours}h)…`);
  const raw = execFileSync('npx', ['wrangler', 'd1', 'execute', db, '--remote', '--json', '--command', sql], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  rows = JSON.parse(raw)[0].results;
}

const meta = {
  title: opt('--title', 'Security events export'),
  environment: opt('--env', 'unspecified'),
  source: opt('--input') ? `Saved rows (${opt('--input')})` : `Cloudflare D1 \`security_events\` table, database \`${opt('--db', 'yumyum-db')}\``,
  purpose: opt('--purpose', 'Stored security events exported as evidence for an incident report.'),
  lookFor: (opt('--look-for', '') || '').split(';;').map((s) => s.trim()).filter(Boolean),
  result: opt('--result', ''),
};
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, toMarkdown(rows, meta));
console.log(`✓ Wrote ${rows.length} events to ${out}`);
