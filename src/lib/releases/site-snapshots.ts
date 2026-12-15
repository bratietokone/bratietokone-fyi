import { projectReleaseView, type ProjectReleaseSettings } from './project-settings';
import { normalizeRepository, validateSnapshot } from './snapshot.mjs';

// Static import, only on the server/build path. Never acquire releases here.
const modules = import.meta.glob('../../config/releases/*/*.json', { eager: true, import: 'default' });
const snapshots = new Map<string, unknown>();
for (const [path, data] of Object.entries(modules)) {
  const repository = path.slice('../../config/releases/'.length, -'.json'.length);
  if (repository !== normalizeRepository(repository)) throw new Error('Non-canonical release snapshot path');
  snapshots.set(repository, validateSnapshot(data, repository));
}
export function getProjectReleaseView(settings?: ProjectReleaseSettings | null) {
  return projectReleaseView(settings, snapshots);
}
