import fs from 'node:fs';
import path from 'node:path';
import type { TranslationBackend } from '@mongodb-docs/translation-service';
import type { TranslateFn } from 'translation-mdx-adapter';
import { requestTranslation } from './batch.js';
import { identifierTerms, isIdentifierLabel } from './toc-identifiers.js';
import type { WarningsHandler } from './warnings.js';

export const TOC_PATH = 'table-of-contents/toc.json';
export const TOC_MEMORY_PATH = 'table-of-contents/toc-strings.json';
export const TOC_BATCH_SIZE = 100;

/** The fields this pass reads or rewrites. Every other field is carried through unchanged. */
export interface TocItem {
  label?: string;
  subTitle?: string;
  items?: TocItem[];
}

export type TocMemory = Record<string, string>;

export interface TocBatchResult {
  translations: Record<string, string | null>;
  errors: Record<string, string>;
}

export type TocTranslateFn = (
  payload: Record<string, string>,
  nonTranslatableTerms: string[],
) => Promise<TocBatchResult>;

export interface TocSyncOptions {
  sourceRoot: string;
  targetRoot: string;
  locale: string;
  mode: 'incremental' | 'full';
  dryRun: boolean;
  batchSize?: number;
}

export interface TocFailure {
  source: string;
  error: string;
}

export interface TocSummary {
  status: 'skipped' | 'synced';
  translated: number;
  reused: number;
  removed: number;
  failures: TocFailure[];
}

export function makeTocTranslateFn(
  backend: TranslationBackend,
  targetLocale: string,
  onWarnings?: WarningsHandler,
): TocTranslateFn {
  return async (payload, nonTranslatableTerms) => {
    const res = await requestTranslation(backend, targetLocale, payload, nonTranslatableTerms);
    const errors: Record<string, string> = {};
    for (const [key, error] of Object.entries(res.errors)) errors[key] = `${error.code}: ${error.message}`;
    if (res.warnings !== undefined) onWarnings?.(res.warnings, res.meta);
    return { translations: res.translations, errors };
  };
}

/** Adapts an all-or-nothing TranslateFn, as injected by tests and callers without a backend. */
export function tocTranslateFnFrom(translateFn: TranslateFn): TocTranslateFn {
  return async (payload, nonTranslatableTerms) => ({
    translations: await translateFn(payload, nonTranslatableTerms),
    errors: {},
  });
}

export function collectStrings(items: TocItem[], out: Set<string>): void {
  for (const item of items) {
    for (const value of [item.label, item.subTitle]) {
      const core = value?.trim();
      if (core) out.add(core);
    }
    if (item.items) collectStrings(item.items, out);
  }
}

function applyTranslations(items: TocItem[], lookup: (source: string) => string): TocItem[] {
  return items.map((item) => ({
    ...item,
    ...(item.label !== undefined && { label: lookup(item.label) }),
    ...(item.subTitle !== undefined && { subTitle: lookup(item.subTitle) }),
    ...(item.items && { items: applyTranslations(item.items, lookup) }),
  }));
}

/** Memory keys are trimmed, so a label with stray spaces shares its translation and keeps its spacing. */
function translateLabel(value: string, memory: Map<string, string>): string {
  const core = value.trim();
  const translated = memory.get(core);
  if (translated === undefined) return value;
  const leading = value.slice(0, value.indexOf(core));
  const trailing = value.slice(leading.length + core.length);
  return `${leading}${translated}${trailing}`;
}

// A Map, not a plain object: labels such as `constructor` or `__proto__` would
// otherwise hit Object.prototype on lookup and assignment.
export function readMemory(file: string): Map<string, string> {
  if (!fs.existsSync(file)) return new Map();
  return new Map(Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')) as TocMemory));
}

function writeJson(file: string, value: TocItem[] | TocMemory): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function toSortedMemory(memory: Map<string, string>): TocMemory {
  return Object.fromEntries([...memory.keys()].sort().map((key) => [key, memory.get(key)!]));
}

export async function syncToc(options: TocSyncOptions, translateFn: TocTranslateFn): Promise<TocSummary> {
  const summary: TocSummary = { status: 'skipped', translated: 0, reused: 0, removed: 0, failures: [] };

  const sourceFile = path.join(options.sourceRoot, TOC_PATH);
  if (!fs.existsSync(sourceFile)) return summary;
  summary.status = 'synced';

  const tree = JSON.parse(fs.readFileSync(sourceFile, 'utf8')) as TocItem[];
  if (!Array.isArray(tree)) throw new Error(`${TOC_PATH} must be a JSON array of TOC items`);
  const sourceStrings = new Set<string>();
  collectStrings(tree, sourceStrings);

  const translatable = new Set<string>();
  for (const source of sourceStrings) {
    if (!isIdentifierLabel(source)) translatable.add(source);
  }

  const memoryFile = path.join(options.targetRoot, TOC_MEMORY_PATH);
  const previousMemory = readMemory(memoryFile);
  const memory = new Map<string, string>();
  for (const [source, text] of previousMemory) {
    if (translatable.has(source)) memory.set(source, text);
    else summary.removed++;
  }

  // A full run retranslates every string, so glossary and model changes reach
  // the TOC the same way they reach MDX. A string that fails keeps its
  // previous translation, matching the MDX failure policy.
  const missing = [...translatable]
    .filter((source) => options.mode === 'full' || !memory.has(source))
    .sort();
  summary.reused = translatable.size - missing.length;
  const batchSize = options.batchSize ?? TOC_BATCH_SIZE;

  for (let start = 0; start < missing.length; start += batchSize) {
    const batch = missing.slice(start, start + batchSize);
    const payload: Record<string, string> = {};
    const nonTranslatableTerms = new Set<string>();
    batch.forEach((source, i) => {
      payload[`s${i}`] = source;
      for (const term of identifierTerms(source)) nonTranslatableTerms.add(term);
    });
    let result: TocBatchResult;
    try {
      result = await translateFn(payload, [...nonTranslatableTerms]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      result = { translations: {}, errors: Object.fromEntries(Object.keys(payload).map((k) => [k, message])) };
    }

    batch.forEach((source, i) => {
      const key = `s${i}`;
      const text = result.translations[key]?.trim();
      if (text) {
        memory.set(source, text);
        summary.translated++;
      } else {
        summary.failures.push({ source, error: result.errors[key] ?? 'no translation returned' });
      }
    });
  }

  if (!options.dryRun) {
    const translated = applyTranslations(tree, (value) => translateLabel(value, memory));
    writeJson(path.join(options.targetRoot, TOC_PATH), translated);
    writeJson(memoryFile, toSortedMemory(memory));
  }

  return summary;
}
