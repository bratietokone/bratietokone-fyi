import type { Locale } from '../i18n/config';

export type SupportPlacement = 'footer' | 'page' | 'blocks';
export const supportModes = ['inherit', 'selected', 'disabled'] as const;
export type SupportMode = typeof supportModes[number];
export interface SupportSelection {
  mode?: SupportMode | '' | null;
  platforms?: readonly { id: string }[] | null;
}
export const isSupportId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
interface LocalPresentation {
  description: string;
  footer: boolean;
  page: boolean;
  blocks: boolean;
}
interface Platform {
  id: string;
  name: string;
  url: string;
  logo?: string;
  enabled: boolean;
  en?: LocalPresentation;
  ru?: LocalPresentation;
}
export interface SupportLink {
  id: string;
  name: string;
  url: string;
  logo?: string;
  description: string;
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid support registry: ' + path + ' must be an object');
  }
  return value as Record<string, unknown>;
}
function string(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim()) {
    throw new Error('Invalid support registry: ' + path + ' must be nonempty text without surrounding whitespace');
  }
  return value;
}
function flag(value: unknown, path: string): boolean {
  if (value == null) return false;
  if (typeof value !== 'boolean') throw new Error('Invalid support registry: ' + path + ' must be boolean');
  return value;
}
export function isSupportUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value) || /[\s\\\x00-\x1f\x7f]/.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname && !url.username && !url.password && ['https:', 'http:'].includes(url.protocol));
  } catch {
    return false;
  }
}
function local(value: unknown, path: string): LocalPresentation | undefined {
  if (value == null) return undefined;
  const item = object(value, path);
  if (item.description != null && typeof item.description !== 'string') {
    throw new Error('Invalid support registry: ' + path + '.description must be text');
  }
  return {
    description: (item.description as string | null | undefined) ?? '',
    footer: flag(item.footer, path + '.footer'),
    page: flag(item.page, path + '.page'),
    blocks: flag(item.blocks, path + '.blocks'),
  };
}
export function parseSupportRegistry(value: unknown): Platform[] {
  const registry = object(value, 'root');
  const raw = registry.platforms ?? [];
  if (!Array.isArray(raw)) throw new Error('Invalid support registry: platforms must be a list');
  const ids = new Set<string>();
  return raw.map((entry, index) => {
    const path = 'platforms[' + index + ']';
    const item = object(entry, path);
    const id = string(item.id, path + '.id');
    if (!isSupportId(id) || ids.has(id)) {
      throw new Error('Invalid support registry: duplicate or invalid platform id ' + id);
    }
    ids.add(id);
    const name = string(item.name, path + '.name');
    if (!isSupportUrl(item.url)) throw new Error('Invalid support registry: ' + path + '.url must be an HTTP(S) URL without credentials');
    let logo: string | undefined;
    if (item.logo != null && item.logo !== '') {
      logo = string(item.logo, path + '.logo');
      // Only local Media Manager assets; no remote image requests or traversal.
      if (!/^\/images\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:png|webp|avif|jpe?g|svg|gif)$/i.test(logo)) {
        throw new Error('Invalid support registry: ' + path + '.logo must be a local image under /images/');
      }
    }
    return {
      id, name, url: item.url, logo, enabled: flag(item.enabled, path + '.enabled'),
      en: local(item.en, path + '.en'),
      ru: local(item.ru, path + '.ru'),
    };
  });
}
// Project selections apply to embedded content only; global footer links
// always retain the global placement rules. Selected IDs may be used for
// project-only profiles with all global placement flags turned off.
export function selectSupportLinks(
  platforms: readonly Platform[], locale: Locale, placement: SupportPlacement,
  selection?: SupportSelection | null,
): SupportLink[] {
  const mode = placement === 'footer' ? 'inherit' : selection?.mode || 'inherit';
  if (mode === 'disabled') return [];
  const selected = mode === 'selected' ? new Set((selection?.platforms ?? []).map(item => item.id)) : undefined;
  return platforms.flatMap((platform) => {
    const presentation = platform[locale];
    return platform.enabled && presentation && (selected ? selected.has(platform.id) : presentation[placement])
      ? [{ id: platform.id, name: platform.name, url: platform.url, logo: platform.logo, description: presentation.description }]
      : [];
  });
}
