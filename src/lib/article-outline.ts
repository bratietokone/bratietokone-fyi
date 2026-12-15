export interface ArticleHeading {
  depth: number;
  slug: string;
  text: string;
}

// Use the exact IDs returned by Astro's Markdown renderer. Do not generate
// a second slug, which could disagree with duplicate or Unicode headings.
export function articleOutline(headings: readonly ArticleHeading[]) {
  const seen = new Set<string>();
  return headings.filter(heading => {
    if (!Number.isInteger(heading.depth) || heading.depth < 2 || heading.depth > 4 ||
      !heading.slug || !heading.text.trim() || seen.has(heading.slug)) return false;
    seen.add(heading.slug);
    return true;
  });
}
