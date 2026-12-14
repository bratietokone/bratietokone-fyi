import { fileURLToPath } from 'node:url';
import { syncRepository, checkSnapshots } from './releases/store.mjs';

const root = fileURLToPath(new URL('../src/config/releases/', import.meta.url));
const args = process.argv.slice(2);
try {
  if (args.length === 1 && args[0] === '--check') {
    console.log('[releases] Validated ' + await checkSnapshots(root) + ' stored snapshots (offline)');
  } else {
    const allowRemovals = args.includes('--allow-removals');
    const repositories = args.filter(value => value !== '--allow-removals');
    if (repositories.length !== 1 || args.length !== (allowRemovals ? 2 : 1)) {
      throw new Error('Usage: npm run releases:sync -- owner/repository [--allow-removals]');
    }
    const result = await syncRepository(root, repositories[0], { allowRemovals });
    console.log('[releases] ' + result.repository + ': ' + result.releases + ' releases; ' +
      (result.changed ? 'snapshot updated; review diff before committing' : 'no changes'));
  }
} catch (error) {
  console.error('[releases] ' + error.message);
  process.exitCode = 1;
}
