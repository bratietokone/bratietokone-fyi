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
