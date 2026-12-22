import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Memory } from 'translation-html-adapter';

/**
 * What selects a stored document. Bump's `cache_key` query parameter is
 * deliberately not part of it: it changes on every publish, and one URL
 * serves two documents (the full page, or the bare fragment the page
 * lazy-loads with `partial=true`).
 */
export interface PageKey {
  locale: string;
  /** English path, e.g. `/docs/api/doc/atlas-admin-api-v2/operation/operation-x`. */
  pathname: string;
  partial: boolean;
}

/**
 * Object name of a stored page. b2k derives the same name from a request, so
 * it can read a page without a lookup table.
 */
export function objectName({ locale, pathname, partial }: PageKey): string {
  if (!pathname.startsWith('/docs/') || pathname.split('/').includes('..')) {
    throw new Error(`Not a docs path: ${pathname}`);
  }
  return `${locale}${pathname.replace(/\/+$/, '')}.${partial ? 'partial' : 'page'}.html`;
}

/** Where stored objects live. A directory today; a bucket implements the same three calls. */
export interface ObjectClient {
  /** The object's text, or undefined when it does not exist. */
  get(name: string): Promise<string | undefined>;
  put(name: string, body: string, contentType: string): Promise<void>;
  /** For log lines. */
  describe(): string;
}

/** Objects as files under a directory, laid out as they would be in a bucket. */
export class DirObjects implements ObjectClient {
  readonly #root: string;

  constructor(root: string) {
    this.#root = root;
  }

  async get(name: string): Promise<string | undefined> {
    const file = join(this.#root, name);
    return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
  }

  async put(name: string, body: string): Promise<void> {
    const file = join(this.#root, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }

  describe(): string {
    return this.#root;
  }
}

interface ManifestEntry {
  /** Hash of the English HTML the stored translation was built from. */
  sourceHash: string;
}

/**
 * Translated pages for one locale, plus a manifest of what each was built from.
 * The manifest is per locale (like the memory), so syncs of different locales
 * never overwrite each other's entries.
 */
export class PageStore {
  readonly #objects: ObjectClient;
  readonly #name: string;
  readonly #manifest: Record<string, ManifestEntry>;

  private constructor(objects: ObjectClient, name: string, manifest: Record<string, ManifestEntry>) {
    this.#objects = objects;
    this.#name = name;
    this.#manifest = manifest;
  }

  static async open(objects: ObjectClient, locale: string): Promise<PageStore> {
    const name = `manifest/${locale}.json`;
    const manifest = await objects.get(name);
    return new PageStore(objects, name, manifest ? (JSON.parse(manifest) as Record<string, ManifestEntry>) : {});
  }

  /** True when the stored page was built from English HTML with this hash. */
  isCurrent(key: PageKey, sourceHash: string): boolean {
    return this.#manifest[objectName(key)]?.sourceHash === sourceHash;
  }

  async put(key: PageKey, html: string, sourceHash: string): Promise<void> {
    const name = objectName(key);
    await this.#objects.put(name, html, 'text/html; charset=utf-8');
    this.#manifest[name] = { sourceHash };
  }

  /** Written after the pages it lists, so an interrupted run never records a page it did not finish. */
  async save(): Promise<void> {
    await this.#objects.put(this.#name, JSON.stringify(this.#manifest, null, 2), 'application/json');
  }
}

/** Translation memory for one locale, kept as one JSON object beside the pages. */
export class StoredMemory implements Memory {
  readonly #objects: ObjectClient;
  readonly #name: string;
  readonly #entries: Map<string, string>;

  private constructor(objects: ObjectClient, name: string, entries: Map<string, string>) {
    this.#objects = objects;
    this.#name = name;
    this.#entries = entries;
  }

  static async open(objects: ObjectClient, locale: string): Promise<StoredMemory> {
    const name = `memory/${locale}.json`;
    const stored = await objects.get(name);
    return new StoredMemory(
      objects,
      name,
      new Map(stored ? Object.entries(JSON.parse(stored) as Record<string, string>) : []),
    );
  }

  get(key: string): string | undefined {
    return this.#entries.get(key);
  }

  set(key: string, value: string): void {
    this.#entries.set(key, value);
  }

  get size(): number {
    return this.#entries.size;
  }

  async save(): Promise<void> {
    await this.#objects.put(this.#name, JSON.stringify(Object.fromEntries(this.#entries)), 'application/json');
  }
}
