import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maskIp, centralTime, toMarkdown } from '../lib.mjs';

test('masks public IPv4 and IPv6, keeps localhost', () => {
  assert.equal(maskIp('203.0.113.57'), '203.0.x.x');
  assert.equal(maskIp('2600:1700:abcd:1234::5'), '2600:1700:x:x (masked)');
  assert.equal(maskIp('::1'), '::1');
});

test('times are shown in Central Time', () => {
  assert.equal(centralTime(Date.UTC(2026, 11, 14, 18, 18, 7)), '12/14/2026 12:18:07 CT');
});

test('markdown never contains an unmasked public IP', () => {
  const md = toMarkdown([{ ts: 1, type: 'login_failed', severity: 'medium', ip: '198.51.100.23', method: 'POST', path: '/api/admin/login', status: 401, role: '', user_agent: 'x', detail: 'bad_login' }],
    { title: 't', environment: 'e', source: 's', purpose: 'p' });
  assert.ok(!md.includes('198.51.100.23'));
  assert.ok(md.includes('198.51.x.x'));
});
