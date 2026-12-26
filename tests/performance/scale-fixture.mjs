import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const scales = [
  { projects: 20, articles: 100, news: 50 },
  { projects: 50, articles: 500, news: 200 },
  { projects: 100, articles: 1000, news: 500 },
];

export const scaleSlug = (kind, n) => 'scale-' + kind + '-' + String(n).padStart(4, '0');

export async function writeScaleFixture(workspace, counts) {
  for (const [kind, count] of Object.entries(counts)) {
    const directory = join(workspace.directory, 'src/content', kind, 'en');
    await rm(directory, { recursive: true, force: true });
    await mkdir(directory, { recursive: true });
    for (let n = 1; n <= count; n++) {
      const slug = scaleSlug(kind, n);
      const project = scaleSlug('projects', (n - 1) % counts.projects + 1);
      const fields = kind === 'projects'
        ? ['status: active', 'miniSite: true']
        : [
            'editorialState: published',
            'publishedAt: 2040-01-02T00:00:00Z',
            'relatedProjects:', '  - project: src/content/projects/en/' + project + '.md',
          ];
      const markdown = [
        '---', 'title: Fixture ' + slug, 'translationKey: ' + slug,
        'description: Synthetic benchmark document ' + slug, ...fields,
        '---', '', '## Notes', '',
        'Synthetic technical notes with **emphasis** and inline `code`.',
        '', '- First point', '- Second point', '',
      ].join('\n');
      await writeFile(join(directory, slug + '.md'), markdown, { flag: 'wx' });
    }
  }
}
