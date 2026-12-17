import assert from 'node:assert/strict';
import test from 'node:test';
import { hasInlineVideo, inlineVideoMetadata, publicationHasVideo, publicationVideoPlugin } from '../../src/lib/publication-video.mjs';

const text = value => ({ type: 'text', value });
const element = (tagName, children, properties = {}) => ({ type: 'element', tagName, children, properties });
const video = (label = 'YouTube: Demo', url = 'https://youtu.be/ExampleID05') => element('a', [text(label)], { href: url });
const root = (...children) => ({ type: 'root', children });

test('only recognized plain standalone Markdown links count as inline videos', () => {
  const valid = element('p', [text(' '), video(), text('\n')]);
  assert.equal(hasInlineVideo(root(valid)), true);
  for (const paragraph of [
    element('p', [video('An ordinary link')]),
    element('p', [video('YouTube: Invalid host', 'https://example.invalid/video')]),
    element('p', [text('A sentence '), video()]),
    element('blockquote', [valid]),
    element('pre', [valid]),
    element('p', [element('a', [element('em', [text('YouTube: Emphasis')])], { href: 'https://youtu.be/ExampleID05' })]),
  ]) assert.equal(hasInlineVideo(root(paragraph)), false);
  const file = { data: { astro: { frontmatter: { [inlineVideoMetadata]: true } } } };
  publicationVideoPlugin.after(root(), file);
  assert.equal(file.data.astro.frontmatter[inlineVideoMetadata], false, 'authored metadata is not authoritative');
  publicationVideoPlugin.after(root(valid), file);
  assert.equal(file.data.astro.frontmatter[inlineVideoMetadata], true);
});

test('filter recognizes primary, active YouTube, Vimeo and self-hosted blocks without counting disabled blocks', () => {
  assert.equal(publicationHasVideo({}, true), true);
  assert.equal(publicationHasVideo({ primaryVideo: { url: 'ExampleID05' } }), true);
  for (const source of [{ youtube: 'ExampleID05' }, { vimeo: '12345' }, { src: '/downloads/video.mp4' }]) {
    assert.equal(publicationHasVideo({ blocks: [{ _template: 'video', ...source }] }), true);
    assert.equal(publicationHasVideo({ blocks: [{ _template: 'video', ...source, enabled: false }] }), false);
  }
  assert.equal(publicationHasVideo({ blocks: [{ _template: 'video', youtube: 'not-valid', src: '/downloads/video.mp4' }] }), false);
  assert.equal(publicationHasVideo({ blocks: [{ _template: 'image', src: '/images/video.png' }] }), false);
});
