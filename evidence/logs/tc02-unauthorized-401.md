# TC-02 log: Admin API refuses requests without a valid sign-in

| | |
|---|---|
| **Environment** | Local development server (localhost:8788), signed out |
| **Time** | 12/14/2026 ~11:57 CT |
| **Tool** | Chrome DevTools → Console |
| **Source** | Transcribed from the console shown in `screenshots/tc02-unauthorized-401.png` |
| **Privacy** | No credentials, cookies, or personal data involved |

## Why this log exists

Anyone can edit HTML, CSS, and JavaScript in their own browser, so hiding admin buttons protects
nothing. This test calls the admin API directly, without signing in, to prove the **server** decides
who gets admin data.

## What to look for

- Request 1 has a typo (`/order`) → **404 Not Found**: that route doesn't exist.
- Request 2 uses the real route (`/orders`) → **401 Unauthorized**: the route exists, but the server refused because there was no valid session.
- Chrome's paste warning: the command was reviewed before typing `allow pasting` (self-XSS awareness).

## Console output

```text
> fetch('/api/admin/order').then(r=>r.status).then(console.log)
✖ GET http://localhost:8788/api/admin/order 404 (Not Found)
404

⚠ Warning: Don't paste code into the DevTools Console that you don't understand or haven't
  reviewed yourself. This could allow attackers to steal your identity or take control of your
  computer. Type "allow pasting" below and press Enter to allow pasting.
allow pasting

> fetch('/api/admin/orders').then(r=>r.status).then(console.log)
✖ GET http://localhost:8788/api/admin/orders 401 (Unauthorized)
401
```

## Result

✅ Pass: the admin order list is refused without a signed-in session (401). Enforcement is in
`requireRole()` on the server, not in the browser.
