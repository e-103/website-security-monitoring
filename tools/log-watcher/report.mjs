#!/usr/bin/env node
// Summarize a saved log file as Markdown, ready to paste into an incident report.
// Usage: node report.mjs logs/2026-12-14.ndjson
import { readFileSync, existsSync } from 'node:fs';

const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.error('Usage: node report.mjs logs/<YYYY-MM-DD>.ndjson');
  process.exit(1);
}
const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const recs = read(file);
const alerts = read(file.replace(/\.ndjson$/, '.alerts.ndjson'));

const countBy = (arr, key) => Object.entries(arr.reduce((m, r) => ({ ...m, [key(r)]: (m[key(r)] || 0) + 1 }), {}))
  .sort((a, b) => b[1] - a[1]);
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

const first = recs.length ? new Date(recs[0].ts).toISOString() : '-';
const last = recs.length ? new Date(recs[recs.length - 1].ts).toISOString() : '-';

console.log(`## Log summary: ${file.split('/').pop()}\n`);
console.log(`- Requests: **${recs.length}** (${first} to ${last})`);
console.log(`- Alerts: **${alerts.length}**\n`);
console.log('### Status codes\n');
console.log(table(['Status', 'Count'], countBy(recs, (r) => r.status)));
console.log('\n### Security events (from the site)\n');
const sec = recs.filter((r) => r.security_type);
console.log(sec.length ? table(['Event', 'Count'], countBy(sec, (r) => r.security_type)) : '_None recorded._');
console.log('\n### Alerts\n');
console.log(alerts.length
  ? table(['Time (UTC)', 'Severity', 'Rule', 'Message'], alerts.map((a) => [new Date(a.ts).toISOString(), a.severity, a.rule, a.message]))
  : '_No alerts._');
console.log('\n> IP addresses in this report are from real visitors. Mask them (e.g. 203.0.113.x) before publishing.');
