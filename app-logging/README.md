# Security logging code from the website

This is the code that produces the logs in this repo. It runs inside the ordering site's API and is
copied here because the website's own repository is private.

| File | What it does |
|---|---|
| [`securitylog.js`](securitylog.js) | Decides which requests are security events, builds a safe record (no passwords, tokens, query strings or customer details), stores it, and builds the owner's Security dashboard summary |
| [`schema.sql`](schema.sql) | The `security_events` table and its indexes |
| [`test/securitylog.test.mjs`](test/securitylog.test.mjs) | Tests for classification, token stripping, storage, and that logging failures never break the site |

## How it connects to the site

The API router calls it once, after every response, so every route is covered automatically:

```js
// Record security-relevant outcomes after responding (does not slow the request).
try {
  const event = buildEvent(request, response.status, audit);
  if (event) {
    const p = recordEvent(env.DB, event);
    if (context.waitUntil) context.waitUntil(p); else await p;
  }
} catch { /* logging must never break the site */ }
```

Run the tests: `npm test` (no install needed). Design decisions: [docs/05-security-logging.md](../docs/05-security-logging.md).
