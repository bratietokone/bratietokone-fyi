import { inlineYouTubeVideo } from './youtube.mjs';

// Enhance only top-level Markdown paragraphs consisting of one explicit
// link. Leave text, ordinary links, code, lists and quoted examples alone.
// The original Markdown remains useful without JavaScript.
export function enhanceInlineVideos(prose: HTMLElement) {
  const template = prose.querySelector<HTMLTemplateElement>(':scope > template[data-inline-video-template]');
  if (!template) return;
  for (const paragraph of Array.from(prose.children)) {
    if (paragraph.tagName !== 'P' || paragraph.children.length !== 1) continue;
    const link = paragraph.firstElementChild;
    if (!(link instanceof HTMLAnchorElement) || link.children.length !== 0 ||
      Array.from(paragraph.childNodes).some(node => node !== link && (node.nodeType !== Node.TEXT_NODE || node.textContent?.trim()))) continue;
    const video = inlineYouTubeVideo(link.textContent, link.getAttribute('href'));
    if (!video) continue;
    const fragment = document.importNode(template.content, true);
    const player = fragment.querySelector<HTMLElement>('[data-youtube-player]');
    const heading = player?.querySelector('[data-video-heading]');
    const fallback = player?.querySelector<HTMLAnchorElement>('[data-video-fallback]');
    if (!player || !heading || !fallback) continue;
    player.dataset.inlineVideo = '';
    player.dataset.videoSrc = video.embed;
    player.dataset.videoTitle = video.title;
    player.classList.add('my-6');
    heading.textContent = video.title;
    fallback.href = video.href;
    paragraph.replaceWith(fragment);
  }
}
