import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, readFile, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join } from 'node:path';
import { createCmsWorkspace, installCmsFixture, installCmsSettingsFixture, installCmsLocaleFixtures, commitWorkspaceBaseline,
  fixturePath, builderFixturePath, widgetFixturePath, iconFixturePath, chromeFixturePath,
  siteSettingsPath, themeSettingsPath, russianSettingsPath, localeConfigPath,
  russianPagePath, russianRequiredPages, repositoryRoot } from '../helpers/cms-workspace.mjs';
import { createProcessGroup, startCmsServers } from '../helpers/cms-processes.mjs';

const editor = process.argv.includes('--editor');
let browserExecutable;
if (editor) {
  // Resolve only the installed pinned browser executable from the original
  // Playwright installation, not its HOME or other inherited environment.
  const { chromium } = await import('@playwright/test');
  browserExecutable = chromium.executablePath();
  await access(browserExecutable, constants.X_OK);
}

const originalFixtures = [fixturePath, builderFixturePath, widgetFixturePath, iconFixturePath, chromeFixturePath,
  russianPagePath, ...russianRequiredPages].map((path) => join(repositoryRoot, path));
for (const path of originalFixtures) await assert.rejects(stat(path), { code: 'ENOENT' });
const workspace = await createCmsWorkspace();
const group = createProcessGroup(workspace);
const interrupt = () => group.interrupt();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
const npm = (args, env = {}) => group.run('npm', args, {
  ASTRO_TELEMETRY_DISABLED: '1', ...env,
});
const git = (directory, args) => execFileSync('git', args, {
  cwd: directory, env: workspace.env, encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
});
const contentStatus = (directory) => git(directory, [
  'status', '--porcelain=v1', '--untracked-files=all', '--',
  'src/content', 'src/config/theme', localeConfigPath,
]);

let originalHome;
let originalSettings;
let originalTheme;
let originalRussianSettings;
let originalLocaleConfig;
let originalStatus;
try {
  originalHome = await readFile(join(repositoryRoot, 'src/content/pages/en/home.md'));
  originalSettings = await readFile(join(repositoryRoot, siteSettingsPath));
  originalTheme = await readFile(join(repositoryRoot, themeSettingsPath));
  originalRussianSettings = await readFile(join(repositoryRoot, russianSettingsPath));
  originalLocaleConfig = await readFile(join(repositoryRoot, localeConfigPath));
  originalStatus = contentStatus(repositoryRoot);
  console.log('[cms] Exported committed revision ' + workspace.revision);
  await installCmsFixture(workspace);
  if (editor) {
    await installCmsFixture(workspace, 'builder');
    await installCmsFixture(workspace, 'widgets');
    await installCmsFixture(workspace, 'icons');
    await installCmsFixture(workspace, 'chrome');
    await installCmsSettingsFixture(workspace);
    await installCmsSettingsFixture(workspace, 'theme');
    await installCmsLocaleFixtures(workspace);
  }
  commitWorkspaceBaseline(workspace);
  await npm(['ci', '--no-audit', '--no-fund']);
  await npm(['run', 'tina:check']);
  assert.ok((await stat(join(workspace.directory, 'public/admin/index.html'))).size > 0);
  await npm(['run', 'build']);
  const output = join(workspace.directory, 'dist/cms-test-page/index.html');
  const html = await readFile(output, 'utf8');
  assert.match(html, /CMS fixture baseline heading/);
  assert.match(html, /CMS fixture content/);
  if (editor) {
    const russianHome = await readFile(join(workspace.directory, 'dist/ru/index.html'), 'utf8');
    assert.match(russianHome, /<html\b[^>]*lang="ru"/);
    await assert.rejects(stat(join(workspace.directory, 'dist/ru/cms-test-page/index.html')), { code: 'ENOENT' });
  } else {
    await assert.rejects(stat(join(workspace.directory, 'dist/ru/index.html')), { code: 'ENOENT' });
  }
  console.log('[cms] Isolated Tina build and synthetic page rendering verified');

  if (editor) {
    const stopServers = await startCmsServers(workspace, group);
    try {
      // Run the pinned Playwright package and test files in the exported source.
      await group.run(join(workspace.directory, 'node_modules', '.bin', 'playwright'),
        ['test', '--config', 'playwright.cms.config.ts'],
        { CMS_BROWSER_EXECUTABLE: browserExecutable });
    } finally {
      await stopServers();
    }
    assert.deepEqual(contentStatus(workspace.directory).trimEnd().split('\n').map((line) => line.trimStart()).sort(),
      [...[fixturePath, builderFixturePath, widgetFixturePath, iconFixturePath, chromeFixturePath,
        siteSettingsPath, themeSettingsPath, russianSettingsPath].map((path) => 'M ' + path),
        '?? ' + russianPagePath].sort());
    await npm(['run', 'build']);
    const savedHtml = await readFile(output, 'utf8');
    assert.match(savedHtml, /CMS browser saved title/);
    assert.match(savedHtml, /CMS browser saved description/);
    assert.match(savedHtml, /CMS fixture baseline heading/);
    const builderHtml = await readFile(join(workspace.directory, 'dist/cms-builder-page/index.html'), 'utf8');
    assert.match(builderHtml, /CMS builder added note/);
    assert.match(builderHtml, /CMS builder saved callout description/);
    assert.match(builderHtml, /data-icon="tabler:server"/);
    assert.match(builderHtml, /CMS builder original hero/);
    assert.ok(builderHtml.indexOf('CMS builder added note') < builderHtml.indexOf('CMS builder original hero'));
    assert.doesNotMatch(builderHtml, /CMS builder removable content/);
    const widgetHtml = await readFile(join(workspace.directory, 'dist/cms-widget-settings/index.html'), 'utf8');
    assert.match(widgetHtml, /CMS widget settings hero/);
    assert.match(widgetHtml, /data-spacing="spacious"/);
    assert.match(widgetHtml, /id="cms-widget-hero"/);
    const iconHtml = await readFile(join(workspace.directory, 'dist/cms-icon-picker/index.html'), 'utf8');
    assert.match(iconHtml, /CMS icon picker synthetic callout/);
    assert.doesNotMatch(iconHtml, /data-icon="(?:tabler:(?:server|cpu)|flat-color-icons:about)"/);
    const chromeHtml = await readFile(join(workspace.directory, 'dist/cms-chrome-settings/index.html'), 'utf8');
    assert.match(chromeHtml, /CMS chrome synthetic heading/);
    assert.doesNotMatch(chromeHtml, /<header\b[^>]*\bid="header"/);
    assert.doesNotMatch(chromeHtml, /<footer\b[^>]*\bdata-theme=/);
    assert.match(savedHtml, /<header\b[^>]*\bid="header"[^>]*\bdata-style="solid"/);
    assert.match(savedHtml, /<footer\b[^>]*\bdata-theme="inherit"/);
    assert.match(savedHtml, /CMS saved footer text/);
    const finalTheme = JSON.parse(await readFile(join(workspace.directory, themeSettingsPath), 'utf8'));
    assert.equal(finalTheme.mode, 'dark');
    assert.equal(finalTheme.allowVisitorSwitcher, false);
    assert.equal(finalTheme.light.accent.preset, 'green');
    assert.equal(finalTheme.dark.accent.preset, 'custom');
    assert.equal(finalTheme.dark.accent.custom.primary, '#7ab8ee');
    assert.equal(finalTheme.dark.background, '#182331');
    for (const html of [savedHtml, builderHtml]) {
      assert.match(html, /--theme-light-primary:#16a34a;/);
      assert.match(html, /--theme-dark-primary:#7ab8ee;/);
      assert.match(html, /--theme-dark-background:#182331;/);
      assert.doesNotMatch(html, /<aw-theme-toggle\b/);
    }
    const finalSite = JSON.parse(await readFile(join(workspace.directory, siteSettingsPath), 'utf8'));
    assert.equal(finalSite.general.logoLight, '/images/bratietokone_logo.png');
    assert.equal(finalSite.general.logoDark, '/images/bratietokone_logo_compact.png');
    assert.equal(finalSite.general.logo, '/images/bratietokone_logo_micro.png');
    assert.equal(finalSite.general.logoDarkFallback, 'invert');
    assert.equal(finalSite.general.logoAlt, 'CMS saved logo');
    assert.equal(finalSite.header.logoHeight, 64);
    assert.equal(finalSite.footer.logoHeight, 36);
    assert.equal(finalSite.footer.theme, 'inherit');
    // Match each header/footer independently, not images elsewhere in the page.
    for (const [section, height] of [['header', 64], ['footer', 36]]) {
      const markup = savedHtml.match(new RegExp('<' + section + '\\b[^>]*>[\\s\\S]*?</' + section + '>'))?.[0];
      assert.ok(markup, 'Missing ' + section);
      for (const [variant, source] of [
        ['light', '/images/bratietokone_logo.png'],
        ['dark', '/images/bratietokone_logo_compact.png'],
      ]) {
        const image = markup.match(new RegExp('<img\\b[^>]*class="[^"]*site-theme-logo__' + variant + '[^"]*"[^>]*>'))?.[0];
        assert.ok(image, 'Missing ' + section + ' ' + variant + ' logo');
        assert.ok(image.includes('src="' + source + '"'));
        assert.ok(image.includes('alt="CMS saved logo"'));
        assert.match(image, new RegExp('height:\\s*' + height + 'px'));
        assert.doesNotMatch(image, /site-theme-logo__invert/);
      }
    }
    const russianHtml = await readFile(join(workspace.directory, 'dist/ru/cms-test-page/index.html'), 'utf8');
    const russianHome = await readFile(join(workspace.directory, 'dist/ru/index.html'), 'utf8');
    assert.match(russianHtml, /<html\b[^>]*lang="ru"/);
    assert.match(russianHtml, /Русская тестовая страница опубликована/);
    assert.match(russianHtml, /Описание русской страницы сохранено/);
    assert.match(russianHtml, /Сохранённый русский подвал/);
    assert.match(russianHome, /Русская тестовая главная/);
    assert.match(russianHome, /href="\/ru\/services\/"/);
    assert.match(russianHome, /aria-label="Язык: EN"/);
    assert.match(savedHtml, /<html\b[^>]*lang="en"/);
    assert.match(savedHtml, /aria-label="Language: RU"/);
    assert.doesNotMatch(savedHtml, /Русская тестовая страница опубликована|Сохранённый русский подвал/);
    assert.doesNotMatch(russianHtml, /CMS browser saved title|CMS saved footer text/);
    for (const slug of ['services', 'projects', 'publications']) {
      const localized = await readFile(join(workspace.directory, 'dist/ru', slug, 'index.html'), 'utf8');
      assert.match(localized, /<html\b[^>]*lang="ru"/);
    }
    console.log('[cms] Saved Markdown, site, theme, logo and locale settings and fresh static build verified');
  }
} finally {
  try {
    await group.cleanup();
    if (originalHome !== undefined) {
      assert.deepEqual(await readFile(join(repositoryRoot, 'src/content/pages/en/home.md')), originalHome);
      assert.equal(contentStatus(repositoryRoot), originalStatus);
    }
    if (originalSettings !== undefined) {
      assert.deepEqual(await readFile(join(repositoryRoot, siteSettingsPath)), originalSettings);
    }
    if (originalTheme !== undefined) {
      assert.deepEqual(await readFile(join(repositoryRoot, themeSettingsPath)), originalTheme);
    }
    if (originalRussianSettings !== undefined) {
      assert.deepEqual(await readFile(join(repositoryRoot, russianSettingsPath)), originalRussianSettings);
    }
    if (originalLocaleConfig !== undefined) {
      assert.deepEqual(await readFile(join(repositoryRoot, localeConfigPath)), originalLocaleConfig);
    }
    for (const path of originalFixtures) await assert.rejects(stat(path), { code: 'ENOENT' });
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
    await workspace.cleanup();
    console.log('[cms] Disposable workspace removed');
  }
}
