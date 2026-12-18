import assert from 'node:assert/strict';
import test from 'node:test';
import { renderRss } from '../../src/lib/rss.mjs';

const channel = {
  title: 'R&D · Блог',
  description: 'Recent posts',
  link: 'https://example.invalid/blog/',
  self: 'https://example.invalid/blog/rss.xml?x=1&y=2',
  language: 'ru',
};

test('RSS escapes feed data and encodes text summaries for HTML-rendering readers', () => {
  const xml = renderRss(channel, [{
    title: 'Rust & Linux\u0001 🚀',
    description: '<example> & notes',
    link: 'https://example.invalid/articles/example/',
    publishedAt: new Date('2026-03-10T12:00:00+02:00'),
  }]);
  assert.match(xml, /<title>R&amp;D · Блог<\/title>/);
  assert.match(xml, /rss\.xml\?x=1&amp;y=2"/);
  assert.match(xml, /<title>Rust &amp; Linux 🚀<\/title>/);
  assert.match(xml, /<description>&amp;lt;example&amp;gt; &amp;amp; notes<\/description>/);
  assert.match(xml, /<guid isPermaLink="true">https:\/\/example\.invalid\/articles\/example\/<\/guid>/);
  assert.match(xml, /<pubDate>Tue, 10 Mar 2026 10:00:00 GMT<\/pubDate>/);
});

test('RSS supports an empty channel and rejects invalid dates', () => {
  assert.doesNotMatch(renderRss(channel, []), /<item>/);
  assert.throws(() => renderRss(channel, [{ title: 'Invalid', link: channel.link, publishedAt: new Date(NaN) }]),
    /Invalid RSS publication date/);
});
