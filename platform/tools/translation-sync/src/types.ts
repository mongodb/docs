/** Provider-reported usage and measured cost for one file's translation. */
export interface FileUsage {
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
  attempts: number;
  calls: number;
  calls_with_usage: number;
  /** Sum of the calls' priced dollars; 0 also when nothing was priced. */
  cost_dollars: number;
  /** Pricing card version that priced the calls; null when none were. */
  cost_version: string | null;
  /** Calls whose usage could not be priced; kept so "unpriced" never reads as free. */
  unpriced_calls: number;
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
