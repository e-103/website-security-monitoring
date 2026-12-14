// Pure helpers (no I/O) so they can be unit-tested.

/** Mask an IP so evidence can be published without exposing a real visitor. */
export function maskIp(ip) {
  if (!ip || ip === '::1' || ip === 'local' || ip === '127.0.0.1') return ip || '';
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return ip.split('.').slice(0, 2).concat(['x', 'x']).join('.');
  if (ip.includes(':')) return `${ip.split(':').filter(Boolean).slice(0, 2).join(':')}:x:x (masked)`;
  return 'masked';
}

export function centralTime(ts) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(new Date(ts)).replace(',', '') + ' CT';
}

const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');

/**
 * Build the Markdown evidence file.
 * meta: { title, environment, source, purpose, lookFor[], result }
 */
export function toMarkdown(rows, meta, generatedAt = Date.now()) {
  const sorted = [...rows].sort((a, b) => a.ts - b.ts);
  const counts = {};
  for (const r of sorted) {
    const k = `${r.severity}|${r.type}`;
    counts[k] = (counts[k] || 0) + 1;
  }
  const first = sorted[0] ? centralTime(sorted[0].ts) : '-';
  const last = sorted.length ? centralTime(sorted[sorted.length - 1].ts) : '-';
  const out = [];
  out.push(`# ${meta.title}`, '');
  out.push('| | |', '|---|---|');
  out.push(`| **Environment** | ${cell(meta.environment)} |`);
  out.push(`| **Time range** | ${first} → ${last} |`);
  out.push(`| **Events** | ${sorted.length} |`);
  out.push(`| **Source** | ${cell(meta.source)} |`);
  out.push(`| **Exported** | ${centralTime(generatedAt)} by \`tools/export-events\` |`);
  out.push('| **Privacy** | Public IP addresses masked (last parts replaced with `x`). No passwords, cookies, tokens, or customer data are ever logged. |');
  out.push('');
  out.push('## Why this log exists', '', meta.purpose, '');
  if (meta.lookFor && meta.lookFor.length) {
    out.push('## What to look for', '');
    meta.lookFor.forEach((l) => out.push(`- ${l}`));
    out.push('');
  }
  out.push('## Summary', '', '| Severity | Event type | Count |', '|---|---|---|');
  for (const [k, n] of Object.entries(counts)) {
    const [sev, type] = k.split('|');
    out.push(`| ${sev} | \`${type}\` | ${n} |`);
  }
  out.push('');
  out.push('## Events (oldest first)', '');
  out.push('| # | Time | Severity | Event | HTTP status | Request | Role | IP | Detail |');
  out.push('|---|---|---|---|---|---|---|---|---|');
  sorted.forEach((r, i) => {
    out.push(`| ${i + 1} | ${centralTime(r.ts)} | ${cell(r.severity)} | \`${cell(r.type)}\` | ${cell(r.status)} | \`${cell(r.method)} ${cell(r.path)}\` | ${cell(r.role) || '-'} | ${cell(maskIp(r.ip))} | ${cell(r.detail) || '-'} |`);
  });
  out.push('');
  if (meta.result) out.push('## Result', '', meta.result, '');
  out.push('## Raw log lines (as printed by the server)', '');
  out.push('Each line is the exact JSON the site writes to the Cloudflare log stream, with the IP masked.', '');
  out.push('```json');
  for (const r of sorted) {
    const { id, ...ev } = r; // eslint-disable-line no-unused-vars
    out.push(JSON.stringify({ security_event: { ...ev, ip: maskIp(ev.ip) } }));
  }
  out.push('```', '');
  return out.join('\n');
}
