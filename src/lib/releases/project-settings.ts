import { normalizeRepository, validateSnapshot } from './snapshot.mjs';

export interface ProjectReleaseSettings {
  repository?: string | null;
  syncEnabled?: boolean | null;
  includePrereleases?: boolean | null;
  showVersion?: boolean | null;
  showHistory?: boolean | null;
  showNotes?: boolean | null;
  showDownloads?: boolean | null;
  assetFilters?: readonly { suffix: string }[] | null;
}

export const releaseFlags = [
  'syncEnabled', 'includePrereleases', 'showVersion', 'showHistory', 'showNotes', 'showDownloads',
] as const;
export const maxAssetFilters = 32;

export function isReleaseRepository(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try { normalizeRepository(value); return true; }
  catch { return false; }
}

// Literal, case-insensitive filename suffixes, not regular expressions or
// glob patterns. OR semantics; an empty list includes every uploaded asset.
export function isAssetSuffix(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9._+-]{1,128}$/i.test(value) && /[a-z0-9]/i.test(value);
}

export function normalizeProjectReleaseSettings(input?: ProjectReleaseSettings | null) {
  const repository = input?.repository ? normalizeRepository(input.repository) : undefined;
  const syncEnabled = input?.syncEnabled === true;
  const includePrereleases = input?.includePrereleases === true;
  const showVersion = input?.showVersion === true;
  const showHistory = input?.showHistory === true;
  const showNotes = input?.showNotes === true;
  const showDownloads = input?.showDownloads === true;
  if (!repository && releaseFlags.some(flag => input?.[flag] === true)) {
    throw new Error('GitHub release settings require a repository (owner/name)');
  }
  const filters = input?.assetFilters ?? [];
  if (filters.length > maxAssetFilters || filters.some(item => !isAssetSuffix(item.suffix))) {
    throw new Error('Invalid release asset suffix filters');
  }
  const assetSuffixes = [...new Set(filters.map(item => item.suffix.toLowerCase()))];
  return { repository, syncEnabled, includePrereleases, showVersion, showHistory, showNotes, showDownloads, assetSuffixes };
}

// Future event-driven synchronization uses the union of explicitly enabled
// non-draft projects. The caller supplies the relevant project documents.
// Multiple language variants do not cause repeated API requests.
export function releaseSyncRepositories(projects: readonly { draft?: boolean; releaseSettings?: ProjectReleaseSettings | null }[]) {
  const repositories = new Set<string>();
  for (const project of projects) {
    if (project.draft) continue;
    const settings = normalizeProjectReleaseSettings(project.releaseSettings);
    if (settings.syncEnabled && settings.repository) repositories.add(settings.repository);
  }
  return [...repositories].sort();
}

export type ReleaseRecord = ReturnType<typeof validateSnapshot>['releases'][number];

// Pure presentation contract. Snapshot lookup is injected so build-time
// storage and network acquisition never become dependencies of the widgets.
export function projectReleaseView(input: ProjectReleaseSettings | null | undefined, snapshots: ReadonlyMap<string, unknown>) {
  const settings = normalizeProjectReleaseSettings(input);
  const raw = settings.repository ? snapshots.get(settings.repository) : undefined;
  const snapshot = raw === undefined ? undefined : validateSnapshot(raw, settings.repository);
  const releases = (snapshot?.releases ?? []).filter((release: ReleaseRecord) => settings.includePrereleases || !release.prerelease);
  const project = (release: ReleaseRecord): ReleaseRecord => ({
    ...release,
    notes: settings.showNotes ? release.notes : '',
    assets: settings.showDownloads ? release.assets.filter((asset: ReleaseRecord['assets'][number]) =>
      !settings.assetSuffixes.length || settings.assetSuffixes.some(suffix => asset.name.toLowerCase().endsWith(suffix)),
    ) : [],
  });
  const stable = releases.find((release: ReleaseRecord) => !release.prerelease);
  const preview = releases.find((release: ReleaseRecord) => release.prerelease);
  const showCurrent = settings.showVersion || settings.showNotes || settings.showDownloads;
  return {
    settings,
    snapshotAvailable: snapshot !== undefined,
    latestStable: showCurrent && stable ? project(stable) : undefined,
    latestPrerelease: showCurrent && preview ? project(preview) : undefined,
    history: settings.showHistory ? releases.map(project) : [],
  };
}
