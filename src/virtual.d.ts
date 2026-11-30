/**
 * The virtual module provided by vite.dates.ts: the write time (mtime) of
 * every .org entry as an ISO 8601 string, keyed by the entry path relative
 * to the repository root (e.g. "org/hello-world.org").
 */
declare module 'virtual:org-ssg-entry-dates' {
  const dates: Record<string, string>;
  export default dates;
}
