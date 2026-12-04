/** A byte value: raw bytes, or a string encoded as UTF-8. */
export type FingerprintBytes = Uint8Array | string;

/** The four fingerprints, by meta tag name. */
export type FingerprintName =
  'org-ssg-build' | 'org-ssg-render' | 'org-ssg-entries' | 'org-ssg-content';

/** A page's fingerprints: meta tag name -> 16-hex value. */
export type FingerprintMap = Record<string, string>;

/** One file in a file-set fingerprint: its path and its bytes. */
export interface FileEntry {
  path: string;
  bytes: FingerprintBytes;
}

/** One entry in the entries fingerprint. */
export interface EntryRecord {
  slug: string;
  title: string;
  description: string;
  href: string;
}

/** One entry's record for the content hash (the bytes are added by the caller). */
export interface ContentRecord {
  slug: string;
  title: string;
  description: string;
  date: string | null;
  bytes: FingerprintBytes;
}

/** The kind of an emitted page, for fingerprint assignment. */
export type PageKind = 'index' | 'entry' | 'page';

/** The flavor of a named page: inert (org) or listing-capable (react). */
export type NamedPageKind = 'org' | 'react';

/** The inputs to pageFingerprints. */
export interface PageFingerprintInput {
  kind: PageKind;
  pageKind?: NamedPageKind;
  release: string;
  render: string;
  entries: string;
  content: string;
}

/** A page to (re)write, with its expected fingerprints. */
export interface PlannedPage {
  path: string;
  fingerprints: FingerprintMap;
}

/** The inputs to the emit-stage plan (planBuild). */
export interface BuildPlan {
  pages: PlannedPage[];
  existing: Record<string, FingerprintMap>;
  present: string[];
  keep: string[];
}

/** The result of the emit-stage plan. */
export interface BuildPlanResult {
  write: string[];
  prune: string[];
}

export declare const META: {
  release: FingerprintName;
  render: FingerprintName;
  entries: FingerprintName;
  content: FingerprintName;
};
export declare const TAG_ORDER: FingerprintName[];
export declare const hash16: (parts: FingerprintBytes[]) => string;
export declare const fingerprintFiles: (files: FileEntry[]) => string;
export declare const fingerprintEntries: (entries: EntryRecord[]) => string;
export declare const contentHash: (entry: ContentRecord) => string;
export declare const pageFingerprints: (
  input: PageFingerprintInput,
) => FingerprintMap;
export declare const isFresh: (
  expected: FingerprintMap,
  actual: FingerprintMap | null | undefined,
) => boolean;
export declare const readTags: (html: string) => FingerprintMap;
export declare const tagLines: (fingerprints: FingerprintMap) => string;
export declare const planBuild: (input: BuildPlan) => BuildPlanResult;
