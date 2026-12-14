# 4. Security test: "Never trust the client"

## Observation

Editing CSS or HTML in Chrome DevTools changes how the page looks, which can look like changing
the live site. It isn't: DevTools edits only change the copy in **my own browser**. Reloading
the page or opening it on another device shows the original.

**Security takeaway:** any visitor can change anything in their browser (HTML, CSS, JavaScript,
displayed prices, hidden buttons). Security must therefore be enforced **on the server**.

## Test cases

| ID | Test | Expected | Result | Evidence |
|---|---|---|---|---|
| TC-01 | Edit CSS in DevTools, then reload and check on a second device | Change disappears on reload; other device unaffected | Not yet run | |
| TC-02 | Call the admin orders API without signing in: `fetch('/api/admin/orders')` | `401 Unauthorized` | ✅ Pass: 401 | `screenshots/tc02-unauthorized-401.png`, `evidence/logs/tc02-unauthorized-401.md` |
| TC-02b | Same call with a typo in the path: `/api/admin/order` | `404 Not Found` (route doesn't exist) | ✅ 404 | same screenshot |
| TC-03 | Change an item's displayed price to $0.01 in DevTools, then place a pay-at-pickup order (**local test server only**) | Order total uses the real menu price | Not yet run | |
| TC-04 | Sign in as staff, call an owner-only API (`PUT /api/admin/settings`) | `403 Forbidden` | Not yet run | |

### What 401 vs. 404 tells you

- **404** means the route doesn't exist.
- **401** means the route exists, but the server refused because there is no valid session.

An attacker probing the API learns which routes exist from this difference. That's normal for
REST APIs, and the protection is that the 401 reveals no data.

## Why it passes

- **Prices:** `lib/pricing.js` ignores any price sent by the browser. The browser sends only item
  IDs, option IDs, and quantities; every price is looked up from the database on the server.
- **Admin data:** every admin route calls `requireRole()` (`lib/auth.js`), which checks a
  server-side session before returning anything.

## Process notes

- Chrome showed a **self-XSS warning** ("Don't paste code into the DevTools Console…") when I pasted
  the test command. I reviewed what the code did (one read-only request to my own site, printing
  the status code) before typing `allow pasting`. Never paste console code you don't understand.
- Tampering tests that create orders run on the **local development server**
  (`npm run dev` → `localhost:8788`), not production, so they don't create real orders.
- Screenshots use fake customer details, and personal info is blurred before committing.
