// Public, deterministic release data. No author/uploader, counters, commit
// references, credentials or fetch timestamps. Treat notes as plain text.
/** @typedef {{id: number, name: string, size: number, url: string}} ReleaseAsset */
/** @typedef {{id: number, tag: string, title: string, publishedAt: string, prerelease: boolean, notes: string, url: string, assets: ReleaseAsset[]}} ReleaseRecord */
/** @typedef {{schemaVersion: 1, repository: string, releases: ReleaseRecord[]}} ReleaseSnapshot */

const maxText = 250000;
const maxReleases = 10000;
const maxAssets = 10000;
function fail(message) { throw new Error('Invalid release snapshot: ' + message); }
function object(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(label);
  return value;
}
function list(value, limit, label) {
  if (!Array.isArray(value) || value.length > limit) fail(label);
  return value;
}
function text(value, label, max = 1024, empty = false) {
  if (typeof value !== 'string' || value.length > max ||
      (!empty && !value.trim()) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) fail(label);
  return value;
}
function segmentText(value, label, allowSlash = false) {
  const result = text(value, label);
  if (/[\r\n\t\\]/.test(result) || (!allowSlash && result.includes('/')) ||
      result.split('/').some(part => !part || part === '.' || part === '..')) fail(label);
  // Reject malformed Unicode before constructing a path.
  try { encodeURIComponent(result); } catch { fail(label); }
  return result;
}
function positiveId(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) fail(label);
  return value;
}
function boolean(value, label) {
  if (typeof value !== 'boolean') fail(label);
  return value;
}
function isoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value) ||
      !Number.isFinite(Date.parse(value))) fail('published date');
  const canonical = new Date(value).toISOString();
  if (canonical.slice(0, 19) !== value.slice(0, 19)) fail('published date');
  return canonical;
}
export function normalizeRepository(value) {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(value)) fail('repository must be owner/name');
  const [, name] = value.split('/');
  if (name === '.' || name === '..') fail('repository name');
  return value.toLowerCase();
}
function publicLink(value, repository, suffix) {
  if (typeof value !== 'string' || /[\s\\]/.test(value)) fail('invalid public release URL');
  let url, pathname;
  try { url = new URL(value); pathname = decodeURIComponent(url.pathname); }
  catch { fail('invalid public release URL'); }
  const parts = pathname.split('/');
  if (url.protocol !== 'https:' || url.host !== 'github.com' || url.username || url.password ||
      url.search || url.hash || parts.slice(1, 3).join('/').toLowerCase() !== repository ||
      '/' + parts.slice(3).join('/') !== suffix) fail('unexpected public release URL');
  return url.href;
}
function unique(items, key, label) {
  if (new Set(items.map(item => item[key])).size !== items.length) fail('duplicate ' + label);
}
function sortedAssets(assets) {
  unique(assets, 'id', 'asset ID');
  unique(assets, 'name', 'asset name');
  return assets.sort((a, b) => a.id - b.id);
}
/** @returns {ReleaseAsset} */
function normalizeAsset(value, repository, tag) {
  const item = object(value, 'asset');
  const id = positiveId(item.id, 'asset ID');
  const name = segmentText(item.name, 'asset name');
  if (!Number.isSafeInteger(item.size) || item.size < 0) fail('asset size');
  return { id, name, size: item.size, url: publicLink(item.url, repository, '/releases/download/' + tag + '/' + name) };
}
/** @returns {ReleaseRecord} */
function normalizeRelease(value, repository) {
  const item = object(value, 'release');
  const id = positiveId(item.id, 'release ID');
  const tag = segmentText(item.tag, 'tag', true);
  const title = text(item.title, 'release title', 4096);
  const publishedAt = isoDate(item.publishedAt);
  const prerelease = boolean(item.prerelease, 'prerelease');
  const notes = text(item.notes, 'release notes', maxText, true);
  const url = publicLink(item.url, repository, '/releases/tag/' + tag);
  const assets = sortedAssets(list(item.assets, maxAssets, 'assets').map(asset => normalizeAsset(asset, repository, tag)));
  return { id, tag, title, publishedAt, prerelease, notes, url, assets };
}
// Reconstruct an allowlisted snapshot instead of serializing API responses.
// Canonical ordering makes changes independent of API page/asset ordering.
/**
 * @param {unknown} value
 * @param {string} [expectedRepository]
 * @returns {ReleaseSnapshot}
 */
export function validateSnapshot(value, expectedRepository) {
  const item = object(value, 'root');
  if (item.schemaVersion !== 1) fail('schema version');
  const repository = normalizeRepository(item.repository);
  if (expectedRepository !== undefined && repository !== normalizeRepository(expectedRepository)) fail('repository mismatch');
  const releases = list(item.releases, maxReleases, 'releases').map(release => normalizeRelease(release, repository));
  unique(releases, 'id', 'release ID');
  unique(releases, 'tag', 'release tag');
  releases.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt, 'en') || b.id - a.id);
  return { schemaVersion: 1, repository, releases };
}
export function normalizeGithubReleases(repository, records) {
  const releases = [];
  for (const raw of list(records, maxReleases, 'GitHub releases')) {
    const item = object(raw, 'GitHub release');
    if (boolean(item.draft, 'draft')) continue;
    const tag = segmentText(item.tag_name, 'tag', true);
    const assets = [];
    for (const rawAsset of list(item.assets, maxAssets, 'GitHub assets')) {
      const asset = object(rawAsset, 'GitHub asset');
      if (asset.state === 'new') continue; // An unfinished upload is not a download.
      if (asset.state !== 'uploaded') fail('unknown asset state');
      assets.push({ id: asset.id, name: asset.name, size: asset.size, url: asset.browser_download_url });
    }
    releases.push({
      id: item.id, tag, title: item.name || tag, publishedAt: item.published_at,
      prerelease: item.prerelease, notes: item.body ?? '', url: item.html_url, assets,
    });
  }
  return validateSnapshot({ schemaVersion: 1, repository, releases }, repository);
}
export function serializeSnapshot(value) {
  return JSON.stringify(validateSnapshot(value), null, 2) + '\n';
}
export function latestRelease(snapshot, includePrereleases = false) {
  return validateSnapshot(snapshot).releases.find(release => includePrereleases || !release.prerelease);
}
// Removal is explicit, including asset disappearance and a release that was
// unpublished or temporarily omitted. Do not silently drop prior data.
export function assertNoRemovals(previous, next) {
  const before = validateSnapshot(previous, next.repository);
  const after = new Map(validateSnapshot(next).releases.map(release => [release.id, release]));
  for (const release of before.releases) {
    const current = after.get(release.id);
    if (!current) throw new Error('Release removal requires --allow-removals: ' + release.tag);
    const assetIds = new Set(current.assets.map(asset => asset.id));
    if (release.assets.some(asset => !assetIds.has(asset.id))) {
      throw new Error('Asset removal requires --allow-removals: ' + release.tag);
    }
  }
}
