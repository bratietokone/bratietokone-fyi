import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { preparePublicBuild } from './public-build.mjs';

const articleCover = '/images/bratietokone_logo_compact.png';
const newsCover = '/images/bratietokone_logo_micro.png';
const newsShareImage = '/images/bratietokone_logo.png';
const newsCanonical = 'https://canonical.example.invalid/dispatch/?edition=1&view=full';
const newsTitle = 'SEO "Dispatch"';
const fixtures = [
  { collection: 'articles', slug: 'cms-seo-reading', state: 'published',
    extra: { cover: articleCover } },
  { collection: 'news', slug: 'cms-seo-dispatch', state: 'published',
    extra: { image: newsCover, seo: { title: newsTitle, canonical: newsCanonical, image: newsShareImage } } },
  { collection: 'news', slug: 'cms-seo-draft', state: 'draft', extra: {} },
  { collection: 'news', slug: 'cms-seo-archive', state: 'archived', extra: {} },
];
const route = ({ collection, slug }) => '/' + collection + '/' + slug + '/';

export const publicationSeoSources = fixtures.map(({ collection, slug, state, extra }) => [
  'src/content/' + collection + '/en/' + slug + '.md',
  '---\n' + JSON.stringify({
    title: 'Synthetic ' + slug,
    translationKey: slug,
    editorialState: state,
    publishedAt: '2024-06-02T00:00:00Z',
    description: 'Synthetic publication for static metadata checks',
    ...extra,
  }, null, 2) + '\n---\n\nSynthetic publication body.\n',
]);

// Assert the generated HTML attributes, including delimiter escaping.
function assertHeadField(head, selector, attribute, value, path) {
  const tags = [...head.matchAll(/<(?:meta|link)\b[^>]*>/g)]
    .filter(([tag]) => tag.includes(' ' + selector + ' '));
  assert.equal(tags.length, 1, path + ' requires exactly one ' + selector);
  assert.ok(tags[0][0].includes(' ' + attribute + '="' + value + '"'), path + ' has wrong ' + selector);
}

export async function verifyPublicationSeo(outDir, origin) {
  const { root, cleanup } = await preparePublicBuild(outDir);
  const output = (path, file) => readFile(join(root, path, file), 'utf8');
  try {
    const sitemap = await output('', 'sitemap-0.xml');
    const feed = await output('blog', 'rss.xml');
    const items = [...feed.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => item);
    for (const fixture of fixtures) {
      const path = route(fixture);
      const url = origin + path;
      const listed = items.filter(item => item.includes('<link>' + url + '</link>'));
      const inSitemap = sitemap.includes('<loc>' + url + '</loc>');
      assert.equal(listed.length, fixture.state === 'published' ? 1 : 0, 'RSS entries for ' + path);
      if (fixture.state === 'draft') {
        await assert.rejects(output(path, 'index.html'), { code: 'ENOENT' });
        assert.equal(inSitemap, false, 'Draft in sitemap: ' + path);
        continue;
      }

      const html = await output(path, 'index.html');
      const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
      if (fixture.state === 'archived') {
        assert.match(html, /data-publication-archived/);
        // Observe the existing archive behavior separately from active discovery.
        console.log('[seo] archive: direct HTML present, RSS absent, sitemap ' +
          (inSitemap ? 'present' : 'absent') + ', robots meta ' +
          (head.includes('name="robots"') ? 'present' : 'absent'));
        continue;
      }

      assert.equal(inSitemap, true, 'Published route missing from sitemap: ' + path);
      assert.ok(listed[0].includes('<guid isPermaLink="true">' + url + '</guid>'), 'Wrong RSS GUID: ' + path);
      const override = fixture.extra.seo;
      const canonical = override ? newsCanonical.replace('&', '&amp;') : url;
      const image = override ? newsShareImage : articleCover;
      assertHeadField(head, 'rel="canonical"', 'href', canonical, path);
      assertHeadField(head, 'property="og:url"', 'content', canonical, path);
      assertHeadField(head, 'property="og:type"', 'content', 'article', path);
      assertHeadField(head, 'property="og:image"', 'content', origin + image, path);
      assert.ok((await stat(join(root, image))).isFile(), 'Share image missing from public output: ' + image);
      if (override) {
        assert.match(head, /property="og:title" content="SEO (?:&quot;|&#34;)Dispatch(?:&quot;|&#34;) [^"]*"/);
        assert.ok(!sitemap.includes('https://canonical.example.invalid/'), 'External override must not rewrite sitemap routes');
        assert.ok(!feed.includes('https://canonical.example.invalid/'), 'External override must not rewrite feed links');
      }
    }
  } finally {
    await cleanup();
  }
}
