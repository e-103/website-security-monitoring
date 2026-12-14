import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createJsonSplitter, normalize } from '../parse.mjs';
import { createDetector } from '../rules.mjs';

const rec = (over) => ({ ts: 0, method: 'GET', path: '/', status: 200, ip: '203.0.113.1', exceptions: [], security_type: '', ...over });

test('splitter handles multi-line JSON, banners and braces inside strings', () => {
  const out = [];
  const push = createJsonSplitter((o) => out.push(o));
  push('Connected...\n{"a": "x}{y",\n "b": {"c": 1}}\n{"d"');
  push(': 2}');
  assert.deepEqual(out, [{ a: 'x}{y', b: { c: 1 } }, { d: 2 }]);
});

test('normalize drops query strings and headers', () => {
  const r = normalize({ eventTimestamp: 5, event: { request: { url: 'https://s.test/order.html?t=SECRET', method: 'GET', headers: { 'cf-connecting-ip': '203.0.113.9', cookie: 'yy_session=abc' } }, response: { status: 200 } } });
  assert.equal(r.path, '/order.html');
  assert.ok(!JSON.stringify(r).includes('SECRET'));
  assert.ok(!JSON.stringify(r).includes('yy_session'));
});

test('brute force alerts exactly once at 5 failures', () => {
  const detect = createDetector();
  const alerts = [];
  for (let i = 0; i < 8; i++) alerts.push(...detect(rec({ ts: i * 1000, method: 'POST', path: '/api/admin/login', status: 401 })));
  assert.equal(alerts.filter((a) => a.rule === 'BRUTE_FORCE_LOGIN').length, 1);
});

test('failures from different IPs do not combine', () => {
  const detect = createDetector();
  const alerts = [];
  for (let i = 0; i < 8; i++) alerts.push(...detect(rec({ ts: i, ip: `203.0.113.${i}`, method: 'POST', path: '/api/admin/login', status: 401 })));
  assert.equal(alerts.length, 0);
});

test('old failures fall out of the 10-minute window', () => {
  const detect = createDetector();
  const alerts = [];
  for (let i = 0; i < 8; i++) alerts.push(...detect(rec({ ts: i * 3 * 60 * 1000, method: 'POST', path: '/api/admin/login', status: 401 })));
  assert.equal(alerts.length, 0);
});

test('sample data triggers every rule it was built for', () => {
  const detect = createDetector();
  const rules = new Set();
  const push = createJsonSplitter((o) => detect(normalize(o)).forEach((a) => rules.add(a.rule)));
  push(readFileSync(new URL('../samples/sample-tail.json', import.meta.url), 'utf8'));
  for (const r of ['BRUTE_FORCE_LOGIN', 'RATE_LIMIT_TRIGGERED', 'PATH_SCANNING', 'BAD_WEBHOOK_SIGNATURE', 'SERVER_ERROR']) {
    assert.ok(rules.has(r), `expected ${r}`);
  }
});
