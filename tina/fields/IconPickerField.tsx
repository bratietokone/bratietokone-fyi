// Tina's admin bundle may use the classic JSX transform, which requires the React value import.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { wrapFieldsWithMeta } from 'tinacms';

type IconLibrary = 'tabler' | 'flat-color-icons';
type Glyph = { body: string; width?: number; height?: number };
type IconData = {
  width?: number;
  height?: number;
  icons: Record<string, Glyph>;
  aliases?: Record<string, { parent: string }>;
};
type IconInput = {
  name: string;
  value?: string | null;
  onChange: (value: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
};

const PAGE_SIZE = 96;

/** Pure pagination used by the Icon Picker and its regression test. */
export function paginateIconNames(names: string[], requestedPage: number, pageSize = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(names.length / pageSize));
  const safePage = Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1;
  const page = Math.min(Math.max(1, safePage), totalPages);
  const start = (page - 1) * pageSize;
  const end = Math.min(start + pageSize, names.length);
  return { page, totalPages, start, end, names: names.slice(start, end) };
}

const POPULAR_TABLER = [
  'server', 'cpu', 'robot', 'network', 'terminal', 'database', 'cloud', 'shield-check',
  'code', 'brand-github', 'brand-telegram', 'device-desktop', 'world', 'settings',
];

const cached: Partial<Record<IconLibrary, IconData>> = {};
const pending: Partial<Record<IconLibrary, Promise<IconData>>> = {};

function loadIcons(library: IconLibrary): Promise<IconData> {
  if (cached[library]) return Promise.resolve(cached[library]);
  if (!pending[library]) {
    pending[library] = (
      library === 'tabler'
        ? import('@iconify-json/tabler/icons.json')
        : import('@iconify-json/flat-color-icons/icons.json')
    ).then((module) => {
      const icons = module.default as IconData;
      cached[library] = icons;
      return icons;
    }).catch((error: unknown) => {
      delete pending[library];
      throw error;
    });
  }
  return pending[library];
}

function libraryFor(value: string): IconLibrary {
  return value.startsWith('flat-color-icons:') ? 'flat-color-icons' : 'tabler';
}

function glyphFor(catalog: IconData | null, name: string): Glyph | undefined {
  if (!catalog) return undefined;
  let key = name;
  for (let depth = 0; depth < 6; depth++) {
    if (catalog.icons[key]) return catalog.icons[key];
    const parent = catalog.aliases?.[key]?.parent;
    if (!parent || parent === key) break;
    key = parent;
  }
  return undefined;
}

function IconPreview({ catalog, name, size = 24 }: { catalog: IconData | null; name: string; size?: number }) {
  const glyph = glyphFor(catalog, name);
  if (!glyph) return <span aria-hidden="true" style={{ color: '#94a3b8', fontSize: 15 }}>?</span>;

  // SVG markup comes from the locally installed Iconify packages, never from Tina input.
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={[0, 0, glyph.width ?? catalog?.width ?? 24, glyph.height ?? catalog?.height ?? 24].join(' ')}
      width={size}
      height={size}
      style={{ display: 'block', flexShrink: 0 }}
      dangerouslySetInnerHTML={{ __html: glyph.body }}
    />
  );
}

// Inline styles are intentional. Tina's generated admin does not reliably include CSS
// imported by custom field modules. The native <dialog> opens in the browser top layer,
// so it is never clipped by Tina's nested form/accordion scroll containers.
const styles: Record<string, CSSProperties> = {
  field: { width: '100%', fontSize: 13, color: '#334155' },
  row: { display: 'flex', alignItems: 'center', gap: 8, width: '100%' },
  preview: {
    display: 'flex', flex: '0 0 40px', alignItems: 'center', justifyContent: 'center',
    width: 40, height: 40, border: '1px solid #cbd5e1', borderRadius: 8,
    background: '#f8fafc', color: '#334155',
  },
  input: {
    flex: '1 1 140px', minWidth: 0, width: '100%', boxSizing: 'border-box',
    height: 40, padding: '8px 10px', border: '1px solid #cbd5e1',
    borderRadius: 8, color: '#0f172a', background: '#fff', fontSize: 13,
  },
  action: {
    flexShrink: 0, height: 40, border: '1px solid #cbd5e1', borderRadius: 8,
    padding: '0 12px', background: '#f8fafc', color: '#1e293b',
    fontSize: 13, fontWeight: 600, cursor: 'pointer',
  },
  clear: {
    flexShrink: 0, width: 36, height: 40, border: '1px solid #cbd5e1',
    borderRadius: 8, background: '#fff', color: '#475569', cursor: 'pointer',
    fontSize: 19,
  },
  dialog: {
    boxSizing: 'border-box', width: 'min(880px, calc(100vw - 32px))',
    maxWidth: 'none', maxHeight: 'calc(100dvh - 32px)', margin: 'auto',
    padding: 0, border: 'none', borderRadius: 14, background: '#fff',
    color: '#0f172a', boxShadow: '0 22px 90px rgba(15, 23, 42, .32)',
    overflow: 'hidden',
  },
  dialogContent: {
    display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
    maxHeight: 'calc(100dvh - 32px)', minHeight: 300,
    fontSize: 14, color: '#0f172a', background: '#fff',
  },
  header: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    gap: 16, padding: '20px 24px', borderBottom: '1px solid #e2e8f0',
  },
  heading: { margin: 0, fontSize: 20, lineHeight: 1.3, fontWeight: 650, color: '#0f172a' },
  subtitle: { margin: '5px 0 0', fontSize: 12, color: '#64748b' },
  close: {
    flexShrink: 0, width: 36, height: 36, border: '1px solid #e2e8f0', borderRadius: 8,
    background: '#fff', fontSize: 23, color: '#475569', cursor: 'pointer',
  },
  toolbar: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12,
    padding: '16px 24px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0',
  },
  libraries: { display: 'flex', flexShrink: 0, gap: 6 },
  search: {
    flex: '1 1 230px', boxSizing: 'border-box', minWidth: 0, height: 40,
    padding: '8px 12px', border: '1px solid #cbd5e1',
    borderRadius: 8, background: '#fff', color: '#0f172a', fontSize: 14,
  },
  gridContainer: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '16px 24px' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 9 },
  tile: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    boxSizing: 'border-box', gap: 9, minWidth: 0, minHeight: 88, padding: '9px 6px',
    border: '1px solid #e2e8f0', borderRadius: 9,
    background: '#fff', color: '#334155', cursor: 'pointer',
  },
  tileName: {
    boxSizing: 'border-box', width: '100%', overflow: 'hidden', whiteSpace: 'nowrap',
    textOverflow: 'ellipsis', fontSize: 11, textAlign: 'center',
  },
  footer: {
    display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
    gap: 12, padding: '12px 24px', borderTop: '1px solid #e2e8f0',
    color: '#64748b', fontSize: 12,
  },
  pageControls: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6,
  },
  pageButton: {
    boxSizing: 'border-box', minWidth: 42, height: 34, padding: '0 9px',
    border: '1px solid #cbd5e1', borderRadius: 7, background: '#fff',
    color: '#334155', fontSize: 12, fontWeight: 600, cursor: 'pointer',
  },
  pageInput: {
    boxSizing: 'border-box', width: 54, height: 34, padding: '4px 5px',
    border: '1px solid #cbd5e1', borderRadius: 7, color: '#0f172a',
    background: '#fff', fontSize: 12, textAlign: 'center',
  },
  status: { margin: 0, padding: '18px 0', color: '#64748b', fontSize: 13 },
};

function IconPicker({ input }: { input: IconInput }) {
  const value = typeof input.value === 'string' ? input.value : '';
  const [library, setLibrary] = useState<IconLibrary>(() => libraryFor(value));
  const [loaded, setLoaded] = useState<{ library: IconLibrary; data: IconData } | null>(null);
  const [search, setSearch] = useState('');
  const [requestedPage, setRequestedPage] = useState(1);
  const [pageText, setPageText] = useState('1');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const gridScrollRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    let active = true;
    setError('');
    loadIcons(library).then((data) => {
      if (active) setLoaded({ library, data });
    }).catch(() => {
      if (active) setError('Could not load icons. You can still enter the name manually.');
    });
    return () => { active = false; };
  }, [library]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      searchRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const catalog = loaded?.library === library ? loaded.data : (cached[library] ?? null);
  const allNames = useMemo(() => {
    if (!catalog) return [];
    return [...new Set([...Object.keys(catalog.icons), ...Object.keys(catalog.aliases ?? {})])].sort();
  }, [catalog]);

  const matching = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (query) return allNames.filter((name) => name.includes(query));
    if (library === 'tabler') {
      const popular = POPULAR_TABLER.filter((name) => allNames.includes(name));
      return [...popular, ...allNames.filter((name) => !popular.includes(name))];
    }
    return allNames;
  }, [allNames, search, library]);

  const pagination = paginateIconNames(matching, requestedPage);

  function goToPage(nextPage: number) {
    const next = Math.min(Math.max(1, Math.trunc(nextPage)), pagination.totalPages);
    setRequestedPage(next);
    setPageText(String(next));
    if (gridScrollRef.current) gridScrollRef.current.scrollTop = 0;
  }

  function commitPageText() {
    const parsed = Number(pageText);
    if (!Number.isInteger(parsed)) {
      setPageText(String(pagination.page));
      return;
    }
    goToPage(parsed);
  }

  function resetPage() {
    setRequestedPage(1);
    setPageText('1');
    if (gridScrollRef.current) gridScrollRef.current.scrollTop = 0;
  }

  const selectedLibrary = libraryFor(value);
  const selectedName = value.includes(':') ? value.split(':').slice(1).join(':') : value;
  const selectedCatalog = cached[selectedLibrary] ?? null;

  function choose(name: string) {
    input.onChange(library + ':' + name);
    setOpen(false);
  }

  function chooseLibrary(next: IconLibrary) {
    setLibrary(next);
    setSearch('');
    resetPage();
    searchRef.current?.focus();
  }

  function updateText(next: string) {
    input.onChange(next);
    const nextLibrary = libraryFor(next);
    if (nextLibrary !== library) setLibrary(nextLibrary);
  }

  return (
    <div style={styles.field}>
      <div style={styles.row}>
        <span style={styles.preview}>
          {value ? <IconPreview catalog={selectedCatalog} name={selectedName} /> : <span aria-hidden="true">—</span>}
        </span>
        <input
          type="text"
          name={input.name}
          value={value}
          placeholder="tabler:server"
          aria-label="Icon name"
          spellCheck={false}
          style={styles.input}
          onChange={(event) => updateText(event.target.value)}
          onBlur={input.onBlur}
          onFocus={input.onFocus}
        />
        <button type="button" style={styles.action} onClick={() => { resetPage(); setOpen(true); }}>
          Choose icon
        </button>
        {value && (
          <button type="button" style={styles.clear} aria-label="Clear icon"
            title="Clear icon" onClick={() => input.onChange('')}>×</button>
        )}
      </div>
      {/* <dialog>.showModal() places this window in the native top layer of the browser.
          Never set display:flex on <dialog> itself: that would defeat its closed state. */}
      <style>{'.bt-icon-picker-dialog::backdrop { background: rgba(15, 23, 42, .58); } .bt-icon-picker-dialog :focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }'}</style>
      <dialog
        ref={dialogRef}
        className="bt-icon-picker-dialog"
        aria-labelledby={titleId}
        style={styles.dialog}
        onCancel={() => setOpen(false)}
        onClose={() => setOpen(false)}
      >
        <div style={styles.dialogContent}>
          <div style={styles.header}>
            <div>
              <h2 id={titleId} style={styles.heading}>Choose an icon</h2>
              <p style={styles.subtitle}>Select an icon from the library or search by name.</p>
            </div>
            <button type="button" style={styles.close} aria-label="Close icon picker"
              title="Close" onClick={() => setOpen(false)}>×</button>
          </div>
          <div style={styles.toolbar}>
            <div role="group" aria-label="Icon library" style={styles.libraries}>
              {(['tabler', 'flat-color-icons'] as const).map((name) => (
                <button key={name} type="button" aria-pressed={library === name}
                  onClick={() => chooseLibrary(name)}
                  style={{
                    ...styles.action,
                    background: library === name ? '#dbeafe' : '#fff',
                    borderColor: library === name ? '#2563eb' : '#cbd5e1',
                    color: library === name ? '#1d4ed8' : '#334155',
                  }}
                >{name === 'tabler' ? 'Tabler' : 'Flat Color'}</button>
              ))}
            </div>
            <input ref={searchRef} type="search" style={styles.search}
              aria-label="Search icons" placeholder="Search: server, cpu, brand-github…"
              value={search} onChange={(event) => {
                setSearch(event.target.value);
                resetPage();
              }} />
          </div>
          <div ref={gridScrollRef} style={styles.gridContainer}>
            {error ? (
              <p role="alert" style={styles.status}>{error}</p>
            ) : !catalog ? (
              <p role="status" style={styles.status}>Loading icons…</p>
            ) : matching.length === 0 ? (
              <p role="status" style={styles.status}>No matching icons. Try another name.</p>
            ) : (
              <div style={styles.grid} aria-label="Icon results">
                {pagination.names.map((name) => {
                  const selected = value === library + ':' + name;
                  return (
                    <button type="button" key={name} title={name}
                      aria-label={library + ':' + name} aria-pressed={selected}
                      style={{
                        ...styles.tile,
                        borderColor: selected ? '#2563eb' : '#e2e8f0',
                        background: selected ? '#eff6ff' : '#fff',
                      }}
                      onClick={() => choose(name)}
                    >
                      <IconPreview catalog={catalog} name={name} size={28} />
                      <span style={styles.tileName}>{name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div style={styles.footer}>
            <span role="status">
              {catalog
                ? (matching.length ? 'Showing ' + (pagination.start + 1) + '–' + pagination.end : 'Showing 0')
                    + ' of ' + matching.length + ' icons'
                : ' '}
            </span>
            {catalog && pagination.totalPages > 1 && (
              <nav aria-label="Icon result pages" style={styles.pageControls}>
                <button type="button" style={styles.pageButton} disabled={pagination.page === 1}
                  aria-label="First page" onClick={() => goToPage(1)}>First</button>
                <button type="button" style={styles.pageButton} disabled={pagination.page === 1}
                  aria-label="Previous page" onClick={() => goToPage(pagination.page - 1)}>Prev</button>
                <label htmlFor={titleId + '-page'}>Page</label>
                <input id={titleId + '-page'} aria-label="Page number" type="number"
                  min={1} max={pagination.totalPages} step={1} inputMode="numeric"
                  style={styles.pageInput} value={pageText}
                  onChange={(event) => setPageText(event.target.value)}
                  onBlur={commitPageText}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      commitPageText();
                    }
                  }} />
                <span>of {pagination.totalPages}</span>
                <button type="button" style={styles.pageButton} disabled={pagination.page === pagination.totalPages}
                  aria-label="Next page" onClick={() => goToPage(pagination.page + 1)}>Next</button>
                <button type="button" style={styles.pageButton} disabled={pagination.page === pagination.totalPages}
                  aria-label="Last page" onClick={() => goToPage(pagination.totalPages)}>Last</button>
              </nav>
            )}
            <span>{value ? 'Selected: ' + value : 'No icon selected'}</span>
          </div>
        </div>
      </dialog>
    </div>
  );
}

export const IconPickerField = wrapFieldsWithMeta((props: any) => <IconPicker input={props.input} />);
