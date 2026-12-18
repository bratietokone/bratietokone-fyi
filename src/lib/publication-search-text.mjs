export const searchTextMetadata = '__bratietokoneSearchText';
const maxBodyLength = 8_000;
const ignoredElements = new Set(['script', 'style', 'template', 'noscript']);

/** @typedef {{type: string, value?: string, tagName?: string, children?: Node[]}} Node */

/** @param {Node} tree */
export function publicationSearchText(tree) {
  // Index rendered text, not raw HTML, Markdown comments, attributes or URLs.
  const chunks = [];
  let remaining = maxBodyLength;
  /** @param {Node} node */
  function visit(node) {
    if (remaining <= 0) return;
    if (node.type === 'text' && node.value?.trim()) {
      const value = node.value.trim().slice(0, remaining);
      chunks.push(value);
      remaining -= value.length + 1;
    } else if (node.type === 'root' || (node.type === 'element' && !ignoredElements.has(node.tagName ?? ''))) {
      for (const child of node.children ?? []) {
        if (remaining <= 0) break;
        visit(child);
      }
    }
  }
  visit(tree);
  return chunks.join(' ');
}

/** @type {import('satteri').HastPluginDefinition} */
export const publicationSearchTextPlugin = {
  name: 'publication-search-text',
  after(tree, context) {
    const frontmatter = context.data.astro?.frontmatter;
    if (frontmatter) frontmatter[searchTextMetadata] = publicationSearchText(tree);
  },
};
