/**
 * Site-owned spacing presets for AstroWind widgets. No vendor files are edited.
 * Classes are written statically so Tailwind can generate them during build.
 */
export type SectionSpacing = 'default' | 'none' | 'compact' | 'normal' | 'spacious';
export type BlockSpacing = 'inherit' | Exclude<SectionSpacing, 'default'>;

const SPACING_CLASSES: Record<SectionSpacing, string> = {
  default: '',
  none: 'py-0 md:py-0 lg:py-0',
  compact: 'py-6 md:py-8 lg:py-10',
  normal: 'py-8 md:py-10 lg:py-12',
  spacious: 'py-12 md:py-16 lg:py-20',
};

export function resolveSectionSpacing(
  page: SectionSpacing | null | undefined,
  block: BlockSpacing | null | undefined,
): SectionSpacing {
  const inherited = page && Object.hasOwn(SPACING_CLASSES, page) ? page : 'default';
  if (block && block !== 'inherit' && Object.hasOwn(SPACING_CLASSES, block)) return block;
  return inherited;
}

export function sectionSpacingClasses(value: SectionSpacing): string {
  return SPACING_CLASSES[value] ?? '';
}
