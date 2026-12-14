import { normalizeRepository, normalizeGithubReleases } from '../../src/lib/releases/snapshot.mjs';

const origin = 'https://api.github.com';
const pageSize = 100;
const maxPages = 100;
const maxBytes = 16 * 1024 * 1024;

async function responseJson(response) {
  if (!response.ok) throw new Error('GitHub API HTTP ' + response.status +
    (response.status === 403 || response.status === 429 ? ' (possibly rate limited)' : ''));
  if (!response.body) throw new Error('GitHub API response has no body');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error('GitHub API response is too large');
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function nextLink(response, endpoint, page) {
  const links = response.headers.get('link') ?? '';
  const next = [...links.matchAll(/<([^>]+)>\s*;\s*rel="next"/g)];
  if (next.length > 1) throw new Error('Ambiguous GitHub pagination');
  if (!next.length) return false;
  const url = new URL(next[0][1]);
  // Never follow arbitrary URLs from API metadata or redirects.
  // GitHub may use the numeric repository endpoint in Link headers; its
  // next page number is usable, but we construct the original endpoint.
  const path = new URL(endpoint).pathname;
  const numericPath = path.replace(/^\/repos\/[^/]+\/[^/]+/, '/repositories/NUMBER');
  const numericMatch = /^\/repositories\/[1-9]\d*(\/releases(?:\/[1-9]\d*\/assets)?)$/.exec(url.pathname);
  const sameResource = url.pathname === path ||
    (numericMatch && numericPath === '/repositories/NUMBER' + numericMatch[1]);
  if (url.origin !== origin || url.username || url.password || url.hash || !sameResource ||
      url.searchParams.get('page') !== String(page + 1) || url.searchParams.get('per_page') !== String(pageSize) ||
      [...url.searchParams.keys()].some(key => key !== 'page' && key !== 'per_page') ||
      url.searchParams.getAll('page').length !== 1 || url.searchParams.getAll('per_page').length !== 1) {
    throw new Error('Invalid GitHub pagination link');
  }
  return true;
}

async function paginated(endpoint, fetcher) {
  const items = [];
  for (let page = 1; page <= maxPages; page++) {
    const url = new URL(endpoint);
    url.searchParams.set('per_page', String(pageSize));
    url.searchParams.set('page', String(page));
    const response = await fetcher(url.href, {
      redirect: 'error',
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10' },
      signal: AbortSignal.timeout(20000),
    });
    const data = await responseJson(response);
    if (!Array.isArray(data) || data.length > pageSize) throw new Error('Invalid GitHub list response');
    items.push(...data);
    if (!nextLink(response, endpoint, page)) {
      // A full final page can legitimately lack a next link. Ask for the
      // following page so missing pagination metadata cannot truncate history.
      if (data.length < pageSize) return items;
    }
  }
  throw new Error('GitHub pagination limit exceeded; snapshot not updated');
}

export async function fetchReleaseSnapshot(repository, { fetcher = fetch } = {}) {
  const name = normalizeRepository(repository);
  const endpoint = origin + '/repos/' + name + '/releases';
  const releases = await paginated(endpoint, fetcher);
  // Use the dedicated paginated assets endpoint for each published release.
  // Anonymous access deliberately avoids exposing private-repository data.
  const records = [];
  for (const release of releases) {
    if (!release || typeof release !== 'object' || typeof release.draft !== 'boolean') throw new Error('Invalid GitHub release record');
    if (release.draft) continue;
    if (!Number.isSafeInteger(release.id) || release.id <= 0) throw new Error('Invalid GitHub release ID');
    const assets = await paginated(endpoint + '/' + release.id + '/assets', fetcher);
    records.push({ ...release, assets });
  }
  return normalizeGithubReleases(name, records);
}
