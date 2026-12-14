// Detection rules: the "SIEM" part. Each rule looks at a sliding window of
// recent records and returns an alert (or null). Thresholds are deliberately
// simple so they are easy to explain and tune.

export const RULES = [
  {
    id: 'BRUTE_FORCE_LOGIN',
    severity: 'high',
    describe: '5+ failed admin sign-ins from one IP within 10 minutes',
    windowMs: 10 * 60 * 1000,
    check(rec, recent) {
      const isFail = (r) => r.security_type === 'login_failed' || (r.path === '/api/admin/login' && r.status === 401);
      if (!isFail(rec)) return null;
      const n = recent.filter((r) => r.ip === rec.ip && isFail(r)).length;
      return n === 5 ? `${n} failed sign-ins from ${rec.ip}` : null; // alert once at the threshold
    },
  },
  {
    id: 'RATE_LIMIT_TRIGGERED',
    severity: 'high',
    describe: 'The site rate limiter blocked a client (HTTP 429)',
    windowMs: 0,
    check: (rec) => (rec.status === 429 ? `${rec.ip} was rate limited on ${rec.method} ${rec.path}` : null),
  },
  {
    id: 'BAD_WEBHOOK_SIGNATURE',
    severity: 'high',
    describe: 'A payment webhook arrived with an invalid signature (possible forgery)',
    windowMs: 0,
    check: (rec) => (rec.path.startsWith('/api/webhooks/') && rec.status === 400 ? `forged or broken webhook from ${rec.ip}` : null),
  },
  {
    id: 'SERVER_ERROR',
    severity: 'medium',
    describe: 'The site returned a 5xx error or threw an exception',
    windowMs: 0,
    check: (rec) => (rec.status >= 500 || rec.exceptions.length
      ? `${rec.status || 'exception'} on ${rec.method} ${rec.path}${rec.exceptions[0] ? `: ${rec.exceptions[0]}` : ''}`
      : null),
  },
  {
    id: 'ADMIN_PROBING',
    severity: 'medium',
    describe: '10+ denied admin API requests (401/403) from one IP within 5 minutes',
    windowMs: 5 * 60 * 1000,
    check(rec, recent) {
      const denied = (r) => r.path.startsWith('/api/admin/') && r.path !== '/api/admin/login' && (r.status === 401 || r.status === 403);
      if (!denied(rec)) return null;
      const n = recent.filter((r) => r.ip === rec.ip && denied(r)).length;
      return n === 10 ? `${n} denied admin requests from ${rec.ip}` : null;
    },
  },
  {
    id: 'PATH_SCANNING',
    severity: 'low',
    describe: '15+ "not found" requests from one IP within 5 minutes (vulnerability scanner)',
    windowMs: 5 * 60 * 1000,
    check(rec, recent) {
      if (rec.status !== 404) return null;
      const n = recent.filter((r) => r.ip === rec.ip && r.status === 404).length;
      return n === 15 ? `${n} 404s from ${rec.ip}, last: ${rec.path}` : null;
    },
  },
];

const MAX_WINDOW = Math.max(...RULES.map((r) => r.windowMs));

/** Stateful detector. Feed records in time order; get alerts back. */
export function createDetector() {
  const history = [];
  return function detect(rec) {
    history.push(rec);
    while (history.length && history[0].ts < rec.ts - MAX_WINDOW) history.shift();
    const alerts = [];
    for (const rule of RULES) {
      const recent = rule.windowMs ? history.filter((r) => r.ts >= rec.ts - rule.windowMs) : [rec];
      const msg = rule.check(rec, recent);
      if (msg) alerts.push({ ts: rec.ts, rule: rule.id, severity: rule.severity, message: msg });
    }
    return alerts;
  };
}
