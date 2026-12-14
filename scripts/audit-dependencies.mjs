import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { evaluateAuditPolicy } from './audit-policy.mjs';

const levels = ['info', 'low', 'moderate', 'high', 'critical'];

export function validateAuditResult({ status, signal, error, stdout }) {
  // --audit-level=none makes findings non-blocking, but not execution errors.
  if (error || signal || status !== 0) {
    throw new Error('npm audit did not complete successfully (exit ' + status + ', signal ' + (signal ?? 'none') + ')');
  }
  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    throw new Error('npm audit did not return valid JSON');
  }
  if (!report || report.error || report.auditReportVersion !== 2 ||
      !report.vulnerabilities || typeof report.vulnerabilities !== 'object' ||
      Array.isArray(report.vulnerabilities)) {
    throw new Error('npm audit returned an unsupported or incomplete report');
  }
  const counts = report.metadata?.vulnerabilities;
  const dependencies = report.metadata?.dependencies?.total;
  if (!counts || !Number.isSafeInteger(dependencies) || dependencies < 1 ||
      ![...levels, 'total'].every((key) => Number.isSafeInteger(counts[key]) && counts[key] >= 0)) {
    throw new Error('npm audit report is missing valid severity or dependency counts');
  }
  const observed = Object.fromEntries(levels.map((level) => [level, 0]));
  for (const vulnerability of Object.values(report.vulnerabilities)) {
    if (!vulnerability || !levels.includes(vulnerability.severity)) {
      throw new Error('npm audit report contains an invalid severity');
    }
    observed[vulnerability.severity]++;
  }
  if (!levels.every((level) => counts[level] === observed[level]) ||
      counts.total !== Object.values(observed).reduce((sum, count) => sum + count, 0)) {
    throw new Error('npm audit report has inconsistent vulnerability counts');
  }
  return report;
}

function main() {
  const result = spawnSync('npm', [
    'audit', '--json', '--package-lock-only', '--audit-level=none',
    '--include=dev', '--include=optional', '--include=peer',
    '--registry=https://registry.npmjs.org/', '--ignore-scripts',
    '--fetch-retries=1', '--fetch-timeout=30000',
  ], { encoding: 'utf8', timeout: 180_000, maxBuffer: 16 * 1024 * 1024 });
  try {
    const report = validateAuditResult(result);
    const counts = report.metadata.vulnerabilities;
    console.log(JSON.stringify(report, null, 2));
    console.log('[npm-audit] ' + Object.entries(counts).map(([key, count]) => key + '=' + count).join(' '));
    const policy = JSON.parse(readFileSync(new URL('../config/dependency-audit-policy.json', import.meta.url), 'utf8'));
    const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
    const decision = evaluateAuditPolicy(report, lock, policy);
    for (const name of decision.accepted) {
      console.warn('[npm-audit] Temporarily accepted high: ' + name + ' (review before ' + policy.reviewBefore + ')');
    }
    if (decision.unused.length) console.log('[npm-audit] Review unused exceptions: ' + decision.unused.join(', '));
    if (counts.total > 0) {
      const message = 'Dependency advisories require review: ' +
        counts.critical + ' critical, ' + counts.high + ' high, ' +
        counts.moderate + ' moderate, ' + counts.low + ' low, ' + counts.info + ' info.';
      console.warn(process.env.GITHUB_ACTIONS === 'true' ? '::warning::' + message : message);
    } else {
      console.log('[npm-audit] No known advisories returned by the registry.');
    }
    if (decision.blocking.length) {
      for (const message of decision.blocking) console.error('[npm-audit] BLOCK: ' + message);
      throw new Error('Dependency advisory policy rejected ' + decision.blocking.length + ' finding(s)');
    }
    console.log('[npm-audit] Dependency advisory policy passed.');
  } catch (error) {
    // Do not dump raw npm errors/registry responses into a public CI log.
    console.error('[npm-audit] ' + error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
