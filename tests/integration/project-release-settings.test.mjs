import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isReleaseRepository, isAssetSuffix, normalizeProjectReleaseSettings, projectReleaseView, releaseSyncRepositories } from '../../src/lib/releases/project-settings.ts';

const repository = 'example/tool';
const makeRelease = (id, tag, prerelease, publishedAt) => ({
  id, tag, title: tag, prerelease, publishedAt,
  url: 'https://github.com/' + repository + '/releases/tag/' + tag,
  notes: 'Release notes for ' + tag,
  assets: ['tool-linux.RPM', 'tool-windows.zip', 'tool-linux.tar.gz', 'tool.zip.sha256'].map((name, index) => ({
    id: id * 10 + index, name, size: 1024,
    url: 'https://github.com/' + repository + '/releases/download/' + tag + '/' + name,
  })),
});
const snapshot = {
  schemaVersion: 1, repository,
  releases: [
    makeRelease(2, 'v1.0', false, '2024-02-01T00:00:00Z'),
    makeRelease(3, 'v2-beta', true, '2024-03-01T00:00:00Z'),
    makeRelease(1, 'v0.9', false, '2024-01-01T00:00:00Z'),
  ],
};
const snapshots = new Map([[repository, snapshot]]);
const enabled = {
  repository: 'Example/Tool', syncEnabled: true, includePrereleases: true,
  showVersion: true, showHistory: true, showNotes: true, showDownloads: true,
};

test('release settings are opt-in, normalize repository identity, and reject active settings without a repository', () => {
  for (const value of [undefined, null, {}, { repository: '' }]) {
    const settings = normalizeProjectReleaseSettings(value);
    assert.equal(settings.repository, undefined);
    for (const flag of ['syncEnabled', 'includePrereleases', 'showVersion', 'showHistory', 'showNotes', 'showDownloads']) {
      assert.equal(settings[flag], false);
    }
    assert.deepEqual(settings.assetSuffixes, []);
    assert.deepEqual(projectReleaseView(value, snapshots).history, []);
  }
  assert.equal(normalizeProjectReleaseSettings(enabled).repository, repository);
  for (const flag of ['syncEnabled', 'includePrereleases', 'showVersion', 'showHistory', 'showNotes', 'showDownloads']) {
    assert.throws(() => normalizeProjectReleaseSettings({ [flag]: true }), /require a repository/);
  }
  for (const value of ['https://github.com/example/tool', '../tool', 'example/..', 'example/tool/extra', 'example/tool ']) {
    assert.equal(isReleaseRepository(value), false);
    assert.throws(() => normalizeProjectReleaseSettings({ repository: value }));
  }
  assert.equal(isReleaseRepository('Example/Tool'), true);
});

test('locale variants share snapshots and synchronize each public non-draft repository once', () => {
  assert.deepEqual(releaseSyncRepositories([
    { releaseSettings: enabled },
    { releaseSettings: { ...enabled, repository: 'example/tool' } },
    { releaseSettings: { repository: 'example/other', syncEnabled: true } },
    { draft: true, releaseSettings: { repository: 'example/draft', syncEnabled: true } },
    { releaseSettings: { repository: 'example/manual', showVersion: true } },
    {},
  ]), ['example/other', repository]);
  const en = projectReleaseView(enabled, snapshots);
  const ru = projectReleaseView({ repository, showVersion: true }, snapshots);
  assert.equal(en.latestStable.id, ru.latestStable.id);
  assert.equal(en.latestStable.tag, 'v1.0');
  assert.equal(en.latestPrerelease.tag, 'v2-beta');
  assert.equal(ru.latestPrerelease, undefined);
  assert.equal(ru.settings.syncEnabled, false);
  assert.deepEqual(ru.history, []);
  assert.equal(ru.latestStable.notes, '');
  assert.deepEqual(ru.latestStable.assets, []);
});

test('presentation uses independent switches and does not mutate or fetch the shared snapshot', () => {
  const before = JSON.stringify(snapshot);
  const view = projectReleaseView({ ...enabled, syncEnabled: false, showHistory: false, showNotes: false }, snapshots);
  assert.equal(view.settings.syncEnabled, false);
  assert.equal(view.latestStable.tag, 'v1.0');
  assert.equal(view.latestStable.notes, '');
  assert.equal(view.latestStable.assets.length, 4);
  assert.deepEqual(view.history, []);
  const historyOnly = projectReleaseView({ repository, showHistory: true }, snapshots);
  assert.equal(historyOnly.latestStable, undefined);
  assert.deepEqual(historyOnly.history.map(release => release.tag), ['v1.0', 'v0.9']);
  const onlyPreview = projectReleaseView(enabled, new Map([[repository, { ...snapshot, releases: [snapshot.releases[1]] }]]));
  assert.equal(onlyPreview.latestStable, undefined);
  assert.equal(onlyPreview.latestPrerelease.tag, 'v2-beta');
  const absent = projectReleaseView({ repository: 'example/absent', showVersion: true }, snapshots);
  assert.equal(absent.snapshotAvailable, false);
  assert.equal(absent.latestStable, undefined);
  assert.deepEqual(absent.history, []);
  assert.throws(() => projectReleaseView(enabled, new Map([[repository, { ...snapshot, repository: 'other/tool' }]])), /repository mismatch/);
  assert.equal(JSON.stringify(snapshot), before);
});

test('asset filtering uses case-insensitive literal OR suffixes without matching checksums or executing patterns', () => {
  const filters = [{ suffix: '.rpm' }, { suffix: '-linux.tar.gz' }, { suffix: '.RPM' }];
  const view = projectReleaseView({ ...enabled, assetFilters: filters }, snapshots);
  assert.deepEqual(view.settings.assetSuffixes, ['.rpm', '-linux.tar.gz']);
  const names = ['tool-linux.RPM', 'tool-linux.tar.gz'];
  for (const release of [view.latestStable, view.latestPrerelease, ...view.history]) {
    assert.deepEqual(release.assets.map(asset => asset.name), names);
  }
  assert.deepEqual(projectReleaseView({ ...enabled, assetFilters: [{ suffix: '.deb' }] }, snapshots).latestStable.assets, []);
  for (const suffix of ['', '*', '*.zip', '.*', 'a|b', '../file', 'a/b', '.zip\n', 'x'.repeat(129)]) {
    assert.equal(isAssetSuffix(suffix), false);
    assert.throws(() => normalizeProjectReleaseSettings({ ...enabled, assetFilters: [{ suffix }] }), /suffix filters/);
  }
  assert.throws(() => normalizeProjectReleaseSettings({ ...enabled, assetFilters: Array.from({ length: 33 }, () => ({ suffix: '.zip' })) }), /suffix filters/);
});
