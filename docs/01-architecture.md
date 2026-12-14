# 1. Architecture

## Components

| Component | Technology | Security relevance |
|---|---|---|
| Static site | HTML/CSS/JS served by Cloudflare Pages | Public. Anything here can be read and edited by any visitor in their own browser |
| API | Cloudflare Pages Functions (`/api/*`), serverless JavaScript | The trust boundary: every security decision happens here |
| Database | Cloudflare D1 (SQLite) | Orders, menu, password hashes, session hashes, rate-limit counters, security events |
| Secrets | Cloudflare encrypted environment secrets | Payment and email API keys; only readable by server code |
| Payments | Stripe / Square hosted checkout (optional) | Card data never touches the site; payment status arrives by signed webhook |
| Admin panel | `/admin` (same site), owner and staff roles | Highest-value target |

## Trust boundaries

```mermaid
flowchart TB
    subgraph Untrusted["Untrusted: anything the client controls"]
      B[Browser: HTML, CSS, JS, cart, prices shown]
      R[Request headers, body, query string]
    end
    subgraph Trusted["Trusted: server side"]
      API[Pages Functions]
      DB[(D1)]
      SEC[Encrypted secrets]
    end
    B --> R --> API
    API --> DB
    SEC --> API
    EXT[Stripe / Square webhooks] -->|signature verified| API
```

The rule: **the server never trusts data from the browser.** Prices are looked up on the server,
roles come from a server-side session, and webhooks must carry a valid signature.

## Logging data flow

1. A request finishes in the API router (`lib/router.js`).
2. `classify()` decides whether the outcome is security-relevant (sign-in, 401/403/429, bad webhook, 5xx, 404 probe).
3. If it is, `recordEvent()` runs in the background (`waitUntil`, so the visitor isn't slowed down):
   - prints one JSON line → visible in Cloudflare's live log stream
   - inserts a row in `security_events` → visible in the admin Security tab for 30 days
4. `log-watcher` on my laptop reads the live stream, keeps local copies, and applies alert rules.

Why both? Cloudflare Pages Functions only offer **real-time** log streaming with no storage,
so without the database table nothing would be kept once the stream is closed.
