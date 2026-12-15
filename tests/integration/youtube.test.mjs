import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseYouTube, isYouTubeReference, youtubeVideo, isLocalVideoPoster, hasYouTubeVideo, inlineYouTubeVideo } from '../../src/lib/youtube.mjs';

const id = 'ExampleID01';
test('YouTube watch, short, live, Shorts, embed and legacy IDs normalize to one identity', () => {
  for (const url of [id, 'https://youtube.com/watch?v=' + id, 'https://youtu.be/' + id + '?si=tracking',
    'https://www.youtube.com/live/' + id, 'https://m.youtube.com/shorts/' + id,
    'https://www.youtube.com/embed/' + id, 'https://www.youtube-nocookie.com/embed/' + id]) {
    assert.deepEqual(parseYouTube(url), { id, start: 0 });
  }
  assert.deepEqual(parseYouTube('https://youtu.be/' + id + '?t=1h2m3s'), { id, start: 3723 });
  assert.deepEqual(parseYouTube('https://youtu.be/' + id + '?start=42'), { id, start: 42 });
});
test('unsafe and ambiguous video references fail closed', () => {
  for (const url of ['', null, 'javascript:alert(1)', 'http://youtube.com/watch?v=' + id,
    'https://youtube.com.evil.invalid/watch?v=' + id, 'https://evil.invalid/embed/' + id,
    'https://user@youtube.com/watch?v=' + id, 'https://youtube.com:444/watch?v=' + id,
    'https://youtu.be/' + id + '/extra', 'https://youtu.be/' + id + '#t=42',
    'https://youtube.com/watch?v=' + id + '&v=ExampleID02',
    'https://youtu.be/' + id + '?t=1&t=2', 'https://youtu.be/' + id + '?t=-1',
    'https://youtu.be/' + id + '?t=1.5', 'https://youtube.com/playlist?list=PL123']) {
    assert.equal(isYouTubeReference(url), false, String(url));
  }
});
test('model uses controlled URLs, local images, explicit timestamps and no autoplay', () => {
  const view = youtubeVideo({ url: 'https://youtu.be/' + id + '?t=10&autoplay=1', startAt: 42,
    title: ' Example ', poster: '/images/video/cover.webp', language: 'English' });
  assert.equal(view.embed, 'https://www.youtube-nocookie.com/embed/' + id + '?start=42&autoplay=0');
  assert.equal(view.href, 'https://www.youtube.com/watch?v=' + id + '&t=42');
  assert.equal(view.title, 'Example');
  assert.equal(view.language, 'English');
  assert.equal(youtubeVideo({ url: '' }), undefined);
  assert.throws(() => youtubeVideo({ url: id, startAt: -1 }));
  assert.throws(() => youtubeVideo({ url: id, poster: 'https://i.ytimg.com/cover.jpg' }));
  assert.equal(isLocalVideoPoster('/images/video/cover.webp'), true);
  for (const value of ['/images/../cover.png', '//images/cover.png', '/images/cover.svg', '/images/cover.png?x=1']) {
    assert.equal(isLocalVideoPoster(value), false);
  }
  assert.equal(youtubeVideo({ url: 'https://youtu.be/' + id + '?t=42', startAt: 0 }).start, 0);
});
test('video presence excludes absent or disabled blocks and supports primary video', () => {
  assert.equal(hasYouTubeVideo({}), false);
  assert.equal(hasYouTubeVideo({ primaryVideo: { url: id } }), true);
  assert.equal(hasYouTubeVideo({ blocks: [{ _template: 'video', youtube: id, enabled: false }] }), false);
  assert.equal(hasYouTubeVideo({ blocks: [{ _template: 'video', youtube: id }] }), true);
});


test('only explicit titled YouTube links opt into an inline player', () => {
  const view = inlineYouTubeVideo('YouTube: Recording', 'https://youtu.be/ExampleID05?t=12');
  assert.equal(view.title, 'Recording');
  assert.equal(view.start, 12);
  assert.equal(view.embed, 'https://www.youtube-nocookie.com/embed/ExampleID05?start=12&autoplay=0');
  for (const [label, href] of [
    ['Ordinary link', 'https://youtu.be/ExampleID05'],
    ['YouTube:', 'https://youtu.be/ExampleID05'],
    ['YouTube:  ', 'https://youtu.be/ExampleID05'],
    ['YouTube: Recording', 'https://example.invalid/watch?v=ExampleID05'],
    ['YouTube: Recording', 'javascript:alert(1)'],
  ]) assert.equal(inlineYouTubeVideo(label, href), undefined);
});
