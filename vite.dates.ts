import { existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Exposes the write time (mtime) of every .org entry as a virtual module,
 * "virtual:org-ssg-entry-dates". Entry dates come from the file system,
 * which is not visible to the compiled .org imports, so they are read here
 * on the Node side at dev/build time and shipped as a plain data module.
 */

const VIRTUAL_ID = 'virtual:org-ssg-entry-dates';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

const rootDir = dirname(fileURLToPath(import.meta.url));
const orgDir = join(rootDir, 'org');

/** Recursively collect every .org file under a directory. */
const collectOrgFiles = (dir: string, out: string[] = []): string[] => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectOrgFiles(path, out);
    } else if (entry.name.endsWith('.org')) {
      out.push(path);
    }
  }
  return out;
};

/**
 * The date map as module code: the mtime of each .org file as an ISO 8601
 * string, keyed by the path relative to the repository root.
 */
const moduleCode = (): string => {
  const dates: Record<string, string> = {};
  if (existsSync(orgDir)) {
    for (const file of collectOrgFiles(orgDir)) {
      const key = relative(rootDir, file).split(sep).join('/');
      dates[key] = new Date(statSync(file).mtimeMs).toISOString();
    }
  }
  return `export default ${JSON.stringify(dates, null, 2)};`;
};

/** True when the changed file is an entry (or a new one) in org/. */
const isEntryFile = (file: string): boolean => {
  const rel = relative(rootDir, file).split(sep).join('/');
  return rel.startsWith('org/') && rel.endsWith('.org');
};

export const entryDates = (): Plugin => ({
  name: 'org-ssg-entry-dates',
  resolveId: (id: string) => (id === VIRTUAL_ID ? RESOLVED_ID : null),
  load: (id: string) => (id === RESOLVED_ID ? moduleCode() : null),
  handleHotUpdate: ({ file, server }) => {
    // Refresh the date map when an entry is written or added, so the
    // reloaded page shows the new write time.
    if (isEntryFile(file)) {
      const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
      if (mod) {
        server.moduleGraph.invalidateModule(mod);
      }
    }
    return null;
  },
});
