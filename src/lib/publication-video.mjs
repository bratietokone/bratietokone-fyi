import { hasYouTubeVideo, inlineYouTubeVideo } from './youtube.mjs';

export const inlineVideoMetadata = '__bratietokoneInlineVideo';

/** @typedef {{type:string, tagName?:string, value?:string, properties?:Record<string, unknown>, children?:Node[]}} Node */

/** @param {Node} tree */
export function hasInlineVideo(tree) {
  return (tree.children ?? []).some(paragraph => {
    if (paragraph.type !== 'element' || paragraph.tagName !== 'p') return false;
    const children = (paragraph.children ?? []).filter(node => node.type !== 'text' || node.value?.trim());
    if (children.length !== 1) return false;
    const [link] = children;
    if (link.type !== 'element' || link.tagName !== 'a' || !link.children?.every(node => node.type === 'text')) return false;
    return Boolean(inlineYouTubeVideo(link.children.map(node => node.value ?? '').join(''), link.properties?.href));
  });
}

/** @type {import('satteri').HastPluginDefinition} */
export const publicationVideoPlugin = {
  name: 'publication-video-presence',
  after(tree, context) {
    const frontmatter = context.data.astro?.frontmatter;
    if (frontmatter) frontmatter[inlineVideoMetadata] = hasInlineVideo(tree);
  },
};

/**
 * @param {{primaryVideo?: Parameters<typeof hasYouTubeVideo>[0]['primaryVideo'],
 * blocks?: readonly {_template?: string, enabled?: boolean, youtube?: string, vimeo?: string, src?: string}[]}} data
 * @param {unknown} inline
 */
export function publicationHasVideo(data, inline = false) {
  return inline === true || hasYouTubeVideo(data) || Boolean(data.blocks?.some(block =>
    block._template === 'video' && block.enabled !== false && !block.youtube &&
    (block.vimeo?.trim() || block.src?.trim())));
}
