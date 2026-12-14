// Pure route contract shared by static path generation and offline tests.
// File identities and URL paths are separate for child documents.
export interface ProjectRecord {
  id: string;
  data: { title: string; draft: boolean; miniSite?: boolean };
}
export interface ProjectPageRecord {
  id: string;
  data: {
    title: string; draft: boolean; project: string; path: string;
    navLabel?: string; navOrder?: number; showInNavigation?: boolean;
  };
}
export interface ProjectNavItem { path: string; label: string; depth: number }
export interface ProjectRoute<P, C> {
  path: string;
  project: P;
  page?: C;
  navigation: ProjectNavItem[];
}
const segment = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const reserved = new Set(['index', '404']);
function validSegment(value: string) {
  return segment.test(value) && !reserved.has(value);
}
export function projectSlug(id: string): string {
  const parts = id.split('/');
  if (parts.length !== 2 || !validSegment(parts[1])) {
    throw new Error('Invalid project slug: ' + id);
  }
  return parts[1];
}
function childPath(value: string) {
  if (!value || !value.split('/').every(validSegment)) {
    throw new Error('Invalid project page path: ' + value);
  }
  return value;
}
export function projectRoutes<P extends ProjectRecord, C extends ProjectPageRecord>(
  projects: readonly P[], pages: readonly C[], locale: string,
): ProjectRoute<P, C>[] {
  const prefix = locale + '/';
  const owners = new Map<string, P>();
  for (const project of projects) {
    if (!project.id.startsWith(prefix) || !project.data.miniSite) continue;
    const slug = projectSlug(project.id);
    if (owners.has(slug)) throw new Error('Duplicate project route: ' + project.id);
    owners.set(slug, project);
  }
  const children = new Map<string, Map<string, C>>();
  for (const page of pages) {
    if (!page.id.startsWith(prefix)) continue;
    const owner = page.data.project;
    if (!validSegment(owner)) throw new Error('Invalid project page owner: ' + page.id);
    const path = childPath(page.data.path);
    if (!owners.has(owner)) {
      if (page.data.draft) continue;
      throw new Error('Missing enabled project owner: ' + page.id + ' (' + owner + ')');
    }
    const group = children.get(owner) ?? new Map<string, C>();
    if (group.has(path)) throw new Error('Duplicate project page route: ' + owner + '/' + path);
    group.set(path, page);
    children.set(owner, group);
  }

  const routes: ProjectRoute<P, C>[] = [];
  for (const [slug, project] of owners) {
    if (project.data.draft) continue;
    const group = children.get(slug) ?? new Map<string, C>();
    const published = [...group.entries()].filter(([path, page]) => {
      if (page.data.draft) return false;
      const parts = path.split('/');
      for (let i = 1; i < parts.length; i++) {
        const parentPath = parts.slice(0, i).join('/');
        const parent = group.get(parentPath);
        if (!parent) throw new Error('Missing intermediate project page: ' + slug + '/' + parentPath);
        if (parent.data.draft) return false;
      }
      return true;
    });
    const byOrder = (a: [string, C], b: [string, C]) =>
      (a[1].data.navOrder ?? 0) - (b[1].data.navOrder ?? 0) || a[0].localeCompare(b[0], 'en');
    // Keep parent and child links adjacent. A hidden menu item does not
    // unpublish its route or hide independently visible child links.
    const navigation: ProjectNavItem[] = [];
    function append(parent: string) {
      for (const [path, page] of published.filter(([path]) =>
        path.slice(0, path.lastIndexOf('/') < 0 ? 0 : path.lastIndexOf('/')) === parent).sort(byOrder)) {
        if (page.data.showInNavigation !== false) {
          navigation.push({ path: slug + '/' + path, label: page.data.navLabel || page.data.title, depth: path.split('/').length - 1 });
        }
        append(path);
      }
    }
    append('');
    routes.push({ path: slug, project, navigation });
    for (const [path, page] of published) routes.push({ path: slug + '/' + path, project, page, navigation });
  }
  return routes;
}
