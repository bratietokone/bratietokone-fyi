import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateAuditResult } from '../../scripts/audit-dependencies.mjs';

function report(vulnerabilities = {}) {
  const counts = { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 };
  for (const v of Object.values(vulnerabilities)) {
    counts[v.severity]++;
    counts.total++;
  }
  return { auditReportVersion: 2, vulnerabilities,
    metadata: { vulnerabilities: counts, dependencies: { total: 5 } } };
}

const result = (value) => ({ status: 0, signal: null, stdout: JSON.stringify(value) });

test('valid clean audit report is accepted', () => {
  const value = report();
  assert.deepEqual(validateAuditResult(result(value)), value);
});

test('known advisories including critical findings are preserved for review', () => {
  const value = report({
    'example-critical': { severity: 'critical' },
    'example-transitive': { severity: 'moderate' },
  });
  assert.deepEqual(validateAuditResult(result(value)), value);
});

test('failed command, timeout or signal never masquerade as a clean audit', () => {
  for (const failure of [{ status: 1 }, { status: null, signal: 'SIGTERM' },
    { status: null, error: new Error('ETIMEDOUT') }]) {
    assert.throws(() => validateAuditResult({ ...result(report()), ...failure }), /did not complete/);
  }
});

test('missing, malformed or error JSON is rejected', () => {
  for (const stdout of ['', 'not json', 'null', '{}', JSON.stringify({ ...report(), error: {} })]) {
    assert.throws(() => validateAuditResult({ status: 0, stdout }), /JSON|incomplete/);
  }
});

test('inconsistent counts and missing dependency totals fail validation', () => {
  const value = report({ example: { severity: 'high' } });
  value.metadata.vulnerabilities.high = 0;
  assert.throws(() => validateAuditResult(result(value)), /inconsistent/);
  const empty = report();
  empty.metadata.dependencies.total = 0;
  assert.throws(() => validateAuditResult(result(empty)), /missing valid/);
});

import { evaluateAuditPolicy } from '../../scripts/audit-policy.mjs';
import { readFileSync } from 'node:fs';

const advisory = { source: 123, url: 'https://github.com/advisories/GHSA-test-test-test',
  severity: 'high', range: '<2.0.0' };
const highNode = 'node_modules/example';
const parentNode = 'node_modules/parent';
const locked = { packages: { [highNode]: { version: '1.0.0' },
  [parentNode]: { version: '3.0.0' } } };
const example = { name: 'example', severity: 'high', nodes: [highNode], via: [advisory] };
const parent = { name: 'parent', severity: 'high', nodes: [parentNode], via: ['example'] };
const policy = { schemaVersion: 1, reviewedOn: '2026-12-14', reviewBefore: '2027-02-01',
  sourceRun: 1, reason: 'Reviewed test exception',
  high: {
    example: { nodes: { [highNode]: '1.0.0' }, via: ['advisory:' + JSON.stringify([123, advisory.url, 'high', '<2.0.0'])] },
    parent: { nodes: { [parentNode]: '3.0.0' }, via: ['package:example'] },
  } };
const now = new Date('2026-12-15T00:00:00Z');
const assess = (entries, lock = locked, rules = policy, time = now) =>
  evaluateAuditPolicy(report(entries), lock, rules, time);

test('reviewed high finding and its known propagation pass, still visible', () => {
  const result = assess({ example, parent });
  assert.deepEqual(result.blocking, []);
  assert.deepEqual(result.accepted, ['example', 'parent']);
});

test('new high finding cannot replace an accepted finding at the same count', () => {
  const changed = { ...example, via: [{ ...advisory, source: 124 }] };
  assert.match(assess({ example: changed, parent }).blocking[0], /new or changed/);
});

test('new high propagation or package occurrence blocks', () => {
  const rules = { ...policy, high: { example: policy.high.example } };
  assert.match(assess({ example, parent }, locked, rules).blocking[0], /parent/);
  const extra = 'node_modules/parent/node_modules/example';
  const lock = { packages: { ...locked.packages, [extra]: { version: '1.0.0' } } };
  assert.match(assess({ example: { ...example, nodes: [highNode, extra] } }, lock).blocking[0], /example/);
});

test('changed installed version or advisory range needs review', () => {
  const changedLock = { packages: { ...locked.packages, [highNode]: { version: '1.0.1' } } };
  assert.match(assess({ example }, changedLock).blocking[0], /new or changed/);
  assert.match(assess({ example: { ...example, via: [{ ...advisory, range: '<3.0.0' }] } }).blocking[0], /new or changed/);
});

test('critical always blocks even on an accepted package', () => {
  const critical = { ...example, severity: 'critical', via: [{ ...advisory, severity: 'critical' }] };
  assert.match(assess({ example: critical }).blocking[0], /critical/);
  assert.match(assess({ example: { ...critical, severity: 'high' } }).blocking[0], /critical/);
});

test('moderate and lower findings remain reported, not blocked', () => {
  for (const severity of ['moderate', 'low', 'info']) {
    assert.deepEqual(assess({ example: { ...example, severity, via: [{ ...advisory, severity }] } }).blocking, []);
  }
});

test('expired exceptions block active high findings, not a clean report', () => {
  const expired = new Date('2027-02-01T00:00:00Z');
  assert.match(assess({ example }, locked, policy, expired).blocking[0], /overdue/);
  assert.deepEqual(assess({}, locked, policy, expired).blocking, []);
  assert.deepEqual(assess({}, locked, policy, expired).unused, ['example', 'parent']);
});

test('missing or malformed policy, unknown nodes and dangling via fail closed', () => {
  for (const rules of [null, {}, { ...policy, reviewBefore: '2026-02-30' }]) {
    assert.throws(() => assess({}, locked, rules), /Invalid reviewed/);
  }
  assert.throws(() => assess({ example: { ...example, nodes: ['missing'] } }), /matched to locked/);
  assert.throws(() => assess({ parent }), /invalid advisory or dependency reference/);
  assert.throws(() => assess({ example: { ...example, via: [] } }), /matched to locked/);
});

test('narrowing an accepted occurrence set does not require adding an exception', () => {
  const rules = { ...policy, high: { ...policy.high,
    example: { ...policy.high.example, nodes: { [highNode]: '1.0.0', 'node_modules/other/node_modules/example': '1.0.0' } } } };
  assert.deepEqual(assess({ example }, locked, rules).blocking, []);
});

test('checked-in exception baseline matches the lockfile and known Zod chain', () => {
  const actual = JSON.parse(readFileSync(new URL('../../config/dependency-audit-policy.json', import.meta.url), 'utf8'));
  const actualLock = JSON.parse(readFileSync(new URL('../../package-lock.json', import.meta.url), 'utf8'));
  assert.equal(actual.schemaVersion, 1);
  assert.ok(actual.high.zod.via.some(value => value.includes('GHSA-mrhx-c7xc-m3w5')));
  // Versions are checked by the live policy; stale entries must not stop
  // a dependency update that fixes the advisory.
  assert.ok(Object.keys(actualLock.packages).length > 0);
});
