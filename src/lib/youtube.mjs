// Pure normalization shared by content validation, Tina and rendering.
const videoId = /^[A-Za-z0-9_-]{11}$/;
const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);
const embedHosts = new Set(['youtube-nocookie.com', 'www.youtube-nocookie.com']);

/** @param {unknown} value @returns {value is number} */
export function isVideoStart(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** @param {string} value */
function parseStart(value) {
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    if (isVideoStart(seconds)) return seconds;
  }
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  if (match && value) {
    const seconds = Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
    if (isVideoStart(seconds)) return seconds;
  }
  throw new Error('Invalid YouTube timestamp');
}

/** @param {unknown} value @returns {{id: string, start: number}} */
export function parseYouTube(value) {
  if (typeof value !== 'string' || value.length > 2048) throw new Error('Invalid YouTube reference');
  const raw = value.trim();
  if (videoId.test(raw)) return { id: raw, start: 0 };
  // Do not accept credentials, encoded path segments, control characters,
  // fragments carrying alternate video IDs, or arbitrary iframe sources.
  if (!raw.startsWith('https://') || /[\s\\%]/.test(raw.split(/[?#]/)[0])) throw new Error('Use an HTTPS YouTube URL');
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) throw new Error('Invalid YouTube URL');
  let id;
  if (url.hostname === 'youtu.be') {
    id = /^\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1];
  } else if (youtubeHosts.has(url.hostname)) {
    if (url.pathname === '/watch') {
      const ids = url.searchParams.getAll('v');
      if (ids.length === 1) id = ids[0];
    } else {
      id = /^\/(?:live|shorts|embed)\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1];
    }
  } else if (embedHosts.has(url.hostname)) {
    id = /^\/embed\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1];
  }
  if (!id || !videoId.test(id)) throw new Error('Invalid YouTube video ID or host');
  const times = [...url.searchParams.getAll('t'), ...url.searchParams.getAll('start')];
  if (times.length > 1) throw new Error('Ambiguous YouTube timestamp');
  return { id, start: times.length ? parseStart(times[0]) : 0 };
}

/** @param {unknown} value */
export function isYouTubeReference(value) {
  try { parseYouTube(value); return true; } catch { return false; }
}

/** @param {unknown} value */
export function isLocalVideoPoster(value) {
  return typeof value === 'string' && value.length <= 240 &&
    /^\/images\/(?:[A-Za-z0-9][A-Za-z0-9_-]*\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|jpe?g|webp|avif|gif)$/i.test(value) &&
    !value.includes('..');
}

/** @typedef {{url?: string|null, title?: string|null, description?: string|null, poster?: string|null, language?: string|null, startAt?: number|null}} YouTubeSettings */
/** @param {YouTubeSettings|null|undefined} input */
export function youtubeVideo(input) {
  if (!input?.url?.trim()) return undefined;
  const { id, start } = parseYouTube(input.url);
  const seconds = input.startAt ?? start;
  if (!isVideoStart(seconds)) throw new Error('Invalid YouTube start time');
  if (input.poster && !isLocalVideoPoster(input.poster)) throw new Error('Use a local video poster under /images/');
  const watch = new URL('https://www.youtube.com/watch');
  watch.searchParams.set('v', id);
  const embed = new URL('https://www.youtube-nocookie.com/embed/' + id);
  if (seconds > 0) {
    watch.searchParams.set('t', String(seconds));
    embed.searchParams.set('start', String(seconds));
  }
  embed.searchParams.set('autoplay', '0');
  return {
    id, start: seconds, href: watch.href, embed: embed.href,
    title: input.title?.trim() || '', description: input.description?.trim() || '',
    poster: input.poster || undefined, language: input.language?.trim() || '',
  };
}

/** @param {{primaryVideo?: YouTubeSettings|null, blocks?: readonly { _template?: string, enabled?: boolean, youtube?: string }[]}} data */
export function hasYouTubeVideo(data) {
  return Boolean(data.primaryVideo?.url && isYouTubeReference(data.primaryVideo.url)) ||
    Boolean(data.blocks?.some(block => block._template === 'video' && block.enabled !== false && isYouTubeReference(block.youtube)));
}


// Deliberate, portable Markdown convention: a standalone link whose text
// starts with "YouTube: ". Ordinary links are never promoted to players.
/** @param {unknown} text @param {unknown} href */
export function inlineYouTubeVideo(text, href) {
  if (typeof text !== 'string' || typeof href !== 'string') return undefined;
  const match = /^YouTube: (.+)$/u.exec(text.trim());
  if (!match || !match[1].trim() || !isYouTubeReference(href)) return undefined;
  return youtubeVideo({ url: href, title: match[1].trim() });
}
