import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export const cmsPorts = Object.freeze({ site: 4329, tina: 4401, data: 9401 });
export const siteOrigin = 'http://127.0.0.1:' + cmsPorts.site;
export const tinaOrigin = 'http://localhost:' + cmsPorts.tina;

// No reuse of an already running developer server. Probe both loopback
// address families where available; readiness also verifies the fixture.
export async function assertCmsPortsFree() {
  for (const port of Object.values(cmsPorts)) {
    for (const host of ['127.0.0.1', '::1']) {
      const probe = createServer();
      try {
        await new Promise((resolve, reject) => {
          probe.once('error', reject);
          probe.listen({ host, port, exclusive: true }, resolve);
        });
      } catch (error) {
        if (host === '::1' && ['EAFNOSUPPORT', 'EADDRNOTAVAIL'].includes(error.code)) continue;
        throw new Error('CMS test port unavailable: ' + host + ':' + port, { cause: error });
      }
      await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
    }
  }
}

export function createProcessGroup(workspace) {
  const processes = new Set();
  let interrupted = false;
  function signal(child, name) {
    if (!child.pid) return;
    try { process.kill(-child.pid, name); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
  }

  function start(command, args, extraEnv = {}) {
    if (interrupted) throw new Error('Isolated CMS check interrupted');
    const child = spawn(command, args, {
      cwd: workspace.directory,
      env: { ...workspace.env, ...extraEnv },
      detached: true,
      stdio: 'inherit',
    });
    const owned = { child, result: undefined };
    owned.done = new Promise((resolve) => {
      child.once('error', (error) => {
        owned.result = { error };
        resolve(owned.result);
      });
      child.once('close', (code, signal) => {
        if (!owned.result) owned.result = { code, signal };
        resolve(owned.result);
      });
    });
    processes.add(owned);
    return owned;
  }

  async function stop(owned) {
    if (!processes.has(owned)) return;
    signal(owned.child, 'SIGTERM');
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      if (!owned.child.pid) break;
      try { process.kill(-owned.child.pid, 0); }
      catch (error) { if (error.code === 'ESRCH') break; throw error; }
      await delay(50);
    }
    signal(owned.child, 'SIGKILL');
    await Promise.race([owned.done, delay(5000, undefined, { ref: false })]);
    processes.delete(owned);
  }

  async function run(command, args, extraEnv) {
    const owned = start(command, args, extraEnv);
    try {
      const result = await owned.done;
      if (result.error) throw result.error;
      if (result.code !== 0 || interrupted) {
        throw new Error('Isolated command failed: ' + command + ' ' + args.join(' ') +
          ' (' + (result.signal ?? result.code) + ')');
      }
    } finally {
      await stop(owned);
    }
  }

  function interrupt() {
    interrupted = true;
    for (const owned of processes) signal(owned.child, 'SIGTERM');
  }

  async function cleanup() {
    const results = await Promise.allSettled(Array.from(processes, stop));
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) throw failed.reason;
  }

  function assertRunning(owned) {
    if (interrupted || owned.result) throw new Error('CMS server exited before readiness');
  }

  return { start, run, stop, interrupt, cleanup, assertRunning };
}

async function waitForReady(label, group, owned, probe, timeout = 120000) {
  const deadline = Date.now() + timeout;
  let last = 'not responding';
  while (Date.now() < deadline) {
    group.assertRunning(owned);
    try {
      if (await probe()) {
        group.assertRunning(owned);
        return;
      }
      last = 'expected fixture or response not present';
    } catch (error) {
      last = error.message;
    }
    await delay(250);
  }
  throw new Error(label + ' readiness timed out: ' + last);
}

export async function startCmsServers(workspace, group, { title = 'CMS fixture page', description, onReady } = {}) {
  await assertCmsPortsFree();
  const bin = (name) => join(workspace.directory, 'node_modules', '.bin', name);
  const tinaStarted = performance.now();
  const tina = group.start(bin('tinacms'), [
    'dev', '--port', String(cmsPorts.tina),
    '--datalayer-port', String(cmsPorts.data), '--noTelemetry',
  ]);
  let astro;
  try {
    await waitForReady('Tina GraphQL', group, tina, async () => {
      const response = await fetch(tinaOrigin + '/graphql', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(3000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: '{ pagesEn(relativePath: "cms-test-page.md") { title description } }' }),
      });
      if (!response.ok) return false;
      const body = await response.json();
      return !body.errors?.length && body.data?.pagesEn?.title === title &&
        (description === undefined || body.data.pagesEn.description === description);
    });

    onReady?.('tinaGraphqlMs', performance.now() - tinaStarted);
    const astroStarted = performance.now();
    astro = group.start(bin('astro'), [
      'dev', '--host', '127.0.0.1', '--port', String(cmsPorts.site),
    ], { ASTRO_TELEMETRY_DISABLED: '1' });
    await waitForReady('Astro site and admin', group, astro, async () => {
      const [page, admin] = await Promise.all([
        fetch(siteOrigin + '/cms-test-page/', { redirect: 'error', signal: AbortSignal.timeout(5000) }),
        fetch(siteOrigin + '/admin/index.html', { redirect: 'error', signal: AbortSignal.timeout(5000) }),
      ]);
      if (!page.ok || !admin.ok) return false;
      const [html, adminHtml] = await Promise.all([page.text(), admin.text()]);
      return html.includes('CMS fixture baseline heading') &&
        (description === undefined || (html.includes(title) && html.includes(description))) &&
        adminHtml.includes('localhost:' + cmsPorts.tina);
    });
    group.assertRunning(tina);
    onReady?.('astroAdminMs', performance.now() - astroStarted);
    console.log('[cms] Local GraphQL and Astro editor endpoints ready');
    return async () => {
      // Stop Astro before Tina; both are owned process groups.
      try { await group.stop(astro); }
      finally { await group.stop(tina); }
    };
  } catch (error) {
    try { if (astro) await group.stop(astro); }
    finally { await group.stop(tina); }
    throw error;
  }
}
