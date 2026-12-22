/** Provider-reported usage for one file's translation; totals of its calls. */
export interface FileUsage {
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
  attempts: number;
  calls: number;
  calls_with_usage: number;
}

export interface ManifestEntry {
  sourceSha256: string;
  translatedAt: string;
  provider: string;
  model: string | null;
  /** Usage the provider reported for this file's translation calls, when any did. */
  usage?: FileUsage;
}

export interface Manifest {
  sourceRepository: string;
  sourceCommit: string | null;
  targetLocale: string;
  files: Record<string, ManifestEntry>;
}

export interface FilePlan {
  translate: string[];
  copy: string[];
  remove: string[];
  unchanged: string[];
}

export interface SyncFailure {
  file: string;
  error: string;
}

export interface SyncSummary {
  translated: string[];
  copied: string[];
  removed: string[];
  failures: SyncFailure[];
  /** Run-wide usage totals across every translated file. */
  usage?: FileUsage;
  /** Translations accepted with a protected-term count change. */
  warnings?: number;
}
