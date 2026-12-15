import type { projectReleaseView, ReleaseRecord } from './project-settings';

export type ProjectReleaseView = ReturnType<typeof projectReleaseView>;
export const releaseWidgets = ['releaseLatest', 'releaseDownloads', 'releaseChangelog', 'releaseHistory'] as const;
export type ReleaseWidgetKind = typeof releaseWidgets[number];
export function isReleaseWidget(value: unknown): value is ReleaseWidgetKind {
  return releaseWidgets.some(kind => kind === value);
}
export function widgetReleases(view: ProjectReleaseView | undefined, kind: ReleaseWidgetKind): ReleaseRecord[] {
  if (!view) return [];
  const current = [view.latestStable, view.latestPrerelease].filter((release): release is NonNullable<typeof release> => release !== undefined);
  switch (kind) {
    case 'releaseLatest': return view.settings.showVersion ? current : [];
    case 'releaseDownloads': return view.settings.showDownloads ? current.filter(release => release.assets.length > 0) : [];
    case 'releaseChangelog': return view.settings.showNotes ? current.filter(release => release.notes.trim()) : [];
    case 'releaseHistory': return view.history;
  }
}
