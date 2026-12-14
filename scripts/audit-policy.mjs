// Narrow, reviewed exceptions to the high-severity dependency gate.
// Report validation and policy enforcement are separate so findings remain visible.
const levels = ['info', 'low', 'moderate', 'high', 'critical'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => typeof value === 'string' && value.length > 0;
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

function viaKey(value, vulnerabilities) {
  if (typeof value === 'string' && Object.hasOwn(vulnerabilities, value)) return 'package:' + value;
  if (object(value) && Number.isSafeInteger(value.source) && value.source > 0 &&
      nonempty(value.url) && nonempty(value.range) && levels.includes(value.severity)) {
    return 'advisory:' + JSON.stringify([value.source, value.url, value.severity, value.range]);
  }
  throw new Error('npm audit contains an invalid advisory or dependency reference');
}

function validatePolicy(policy) {
  if (!object(policy) || policy.schemaVersion !== 1 || !date(policy.reviewedOn) ||
      !date(policy.reviewBefore) || policy.reviewBefore <= policy.reviewedOn ||
      !Number.isSafeInteger(policy.sourceRun) || policy.sourceRun < 1 ||
      !nonempty(policy.reason) || !object(policy.high)) {
    throw new Error('Invalid reviewed dependency advisory policy');
  }
  for (const [name, exception] of Object.entries(policy.high)) {
    if (!nonempty(name) || !object(exception) || !object(exception.nodes) ||
        Object.keys(exception.nodes).length === 0 ||
        !Object.entries(exception.nodes).every(([node, version]) => nonempty(node) && nonempty(version)) ||
        !Array.isArray(exception.via) || exception.via.length === 0 ||
        !exception.via.every(value => nonempty(value) && /^(package|advisory):/.test(value)) ||
        new Set(exception.via).size !== exception.via.length) {
      throw new Error('Invalid high-severity exception: ' + name);
    }
  }
}

export function evaluateAuditPolicy(report, lock, policy, now = new Date()) {
  validatePolicy(policy);
  if (!object(lock?.packages) || !Number.isFinite(now.getTime())) {
    throw new Error('Invalid lockfile or policy evaluation date');
  }
  const today = now.toISOString().slice(0, 10);
  if (today < policy.reviewedOn) throw new Error('Dependency policy review date is in the future');
  const expired = today >= policy.reviewBefore;
  const blocking = [];
  const accepted = [];
  for (const [name, entry] of Object.entries(report.vulnerabilities)) {
    if (entry.name !== name || !levels.includes(entry.severity) ||
        !Array.isArray(entry.nodes) || entry.nodes.length === 0 ||
        new Set(entry.nodes).size !== entry.nodes.length ||
        !entry.nodes.every(node => nonempty(node) && Object.hasOwn(lock.packages, node) &&
          nonempty(lock.packages[node]?.version)) ||
        !Array.isArray(entry.via) || entry.via.length === 0) {
      throw new Error('npm audit report cannot be matched to locked packages: ' + name);
    }
    const via = entry.via.map(value => viaKey(value, report.vulnerabilities));
    if (new Set(via).size !== via.length) throw new Error('Duplicate advisory reference: ' + name);
    // Never allow an embedded critical advisory to pass even if the package
    // summary reports a lower severity. Likewise reject inconsistent high summaries.
    if (entry.severity === 'critical' || entry.via.some(value => value?.severity === 'critical')) {
      blocking.push(name + ': critical advisory');
      continue;
    }
    if (entry.severity !== 'high' && entry.via.some(value => value?.severity === 'high')) {
      blocking.push(name + ': inconsistent high advisory severity');
      continue;
    }
    if (entry.severity !== 'high') continue;
    const exception = Object.hasOwn(policy.high, name) ? policy.high[name] : null;
    if (!exception || expired ||
        !entry.nodes.every(node => Object.hasOwn(exception.nodes, node) &&
          exception.nodes[node] === lock.packages[node].version) ||
        !via.every(value => exception.via.includes(value))) {
      blocking.push(name + ': ' + (expired ? 'exception review overdue' : 'new or changed high-severity finding'));
    } else {
      accepted.push(name);
    }
  }
  const unused = Object.keys(policy.high).filter(name => !accepted.includes(name));
  return { blocking, accepted, unused };
}
