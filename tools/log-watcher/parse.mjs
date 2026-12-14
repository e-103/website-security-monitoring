// Turns raw `wrangler pages deployment tail --format json` output into
// small, privacy-safe records.
//
// wrangler prints one JSON object per request, sometimes spread over many
// lines, so we split the stream by tracking { } depth instead of by line.

export function createJsonSplitter(onObject) {
  let buf = '';
  let depth = 0;
  let inString = false;
  let escaped = false;
  let started = false;
  return function push(chunk) {
    for (const ch of chunk) {
      if (!started) {
        if (ch !== '{') continue; // skip banners like "Connected to deployment..."
        started = true;
      }
      buf += ch;
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          try { onObject(JSON.parse(buf)); } catch { /* ignore a malformed object */ }
          buf = ''; started = false;
        }
      }
    }
  };
}

/** Pull a `security_event` the website printed with console.log, if any. */
function securityEventFrom(logs) {
  for (const entry of logs || []) {
    for (const msg of entry.message || []) {
      if (typeof msg !== 'string' || !msg.includes('security_event')) continue;
      try { return JSON.parse(msg).security_event; } catch { /* not ours */ }
    }
  }
  return null;
}

/**
 * Normalize one tail event. Query strings are removed because customer
 * order links carry a private token there. Headers and cookies are dropped.
 */
export function normalize(raw) {
  const req = (raw.event && raw.event.request) || {};
  const res = (raw.event && raw.event.response) || {};
  let path = '';
  try { path = new URL(req.url).pathname; } catch { path = ''; }
  const headers = req.headers || {};
  const sec = securityEventFrom(raw.logs);
  return {
    ts: raw.eventTimestamp || Date.now(),
    method: req.method || '',
    path,
    status: res.status || (sec && sec.status) || 0,
    ip: headers['cf-connecting-ip'] || (sec && sec.ip) || '',
    country: (req.cf && req.cf.country) || '',
    outcome: raw.outcome || '',
    exceptions: (raw.exceptions || []).map((e) => String(e.message || e.name || 'exception').slice(0, 200)),
    security_type: sec ? sec.type : '',
    severity: sec ? sec.severity : '',
  };
}
