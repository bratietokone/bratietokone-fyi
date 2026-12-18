const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

/** @param {string} value */
function xmlText(value) {
  // Retain XML 1.0 characters, including supplementary Unicode code points.
  return value.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/[&<>"']/g, character => entities[/** @type {keyof typeof entities} */ (character)]);
}

/**
 * @param {{title: string, description: string, link: string, self: string, language: string}} channel
 * @param {readonly {title: string, description?: string, link: string, publishedAt: Date}[]} items
 */
export function renderRss(channel, items) {
  const rows = items.map(({ title, description, link, publishedAt }) => {
    if (!Number.isFinite(publishedAt.getTime())) throw new Error('Invalid RSS publication date: ' + link);
    return [
      '<item>',
      '<title>' + xmlText(title) + '</title>',
      '<link>' + xmlText(link) + '</link>',
      '<guid isPermaLink="true">' + xmlText(link) + '</guid>',
      '<pubDate>' + publishedAt.toUTCString() + '</pubDate>',
      // RSS item descriptions may be rendered as HTML. Encode the plain
      // editorial summary as text there as well as in the surrounding XML.
      ...(description ? ['<description>' + xmlText(xmlText(description)) + '</description>'] : []),
      '</item>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '<channel>',
    '<title>' + xmlText(channel.title) + '</title>',
    '<link>' + xmlText(channel.link) + '</link>',
    '<description>' + xmlText(channel.description) + '</description>',
    '<language>' + xmlText(channel.language) + '</language>',
    '<atom:link href="' + xmlText(channel.self) + '" rel="self" type="application/rss+xml" />',
    ...rows,
    '</channel>', '</rss>', '',
  ].join('\n');
}
