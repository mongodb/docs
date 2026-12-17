import { createHash } from 'node:crypto';
import { extract, reconstruct, tokensIntact, unitToken, type ExtractOptions, type Unit } from './html.js';

/**
 * Maps a flat payload plus the tokens that must survive to translated values.
 * A unit that failed is `null` or left out; the others are still used. To fail
 * the whole batch, throw.
 */
export type TranslateFn = (
  payload: Record<string, string>,
  nonTranslatableTerms: string[],
) => Promise<Record<string, string | null>>;

/** Translation memory: every unit ever translated, by `memoryKey`. */
export interface Memory {
  get(key: string): string | undefined;
  set(key: string, value: string): void;
}

export interface PageStats {
  units: number;
  chars: number;
  /** Units sent for translation because the memory had never seen them. */
  newUnits: number;
  newChars: number;
  /** Units left in English: the translator failed or damaged their markup tokens. */
  failedUnits: number;
}

export const memoryKey = (locale: string, text: string): string =>
  createHash('sha256').update(locale).update('\0').update(text).digest('hex');

export interface TranslateHtmlOptions {
  /** Target locale code. Part of every memory key, so one memory can hold several locales. */
  locale: string;
  translate: TranslateFn;
  memory: Memory;
  /** What to leave untranslated, besides the adapter's defaults. */
  extract?: ExtractOptions;
  /** Most source characters per call to `translate`. */
  batchChars?: number;
  /** Most units per call to `translate`. */
  batchUnits?: number;
  /** Calls to `translate` in flight at once for this page. */
  batchConcurrency?: number;
  /**
   * Units being translated right now, by memory key. Share one map between
   * pages translated at the same time, so a unit two pages both need is sent
   * once and the other page waits for it.
   */
  inFlight?: Map<string, Promise<void>>;
}

function toBatches(entries: [string, Unit][], batchChars: number, batchUnits: number): [string, Unit][][] {
  const batches: [string, Unit][][] = [];
  let batch: [string, Unit][] = [];
  let size = 0;
  for (const entry of entries) {
    if (batch.length > 0 && (batch.length >= batchUnits || size + entry[1].text.length > batchChars)) {
      batches.push(batch);
      batch = [];
      size = 0;
    }
    batch.push(entry);
    size += entry[1].text.length;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

/**
 * Translates one page or fragment. Only units the memory has not seen are
 * sent; the rest of the page is rebuilt from stored translations. Units that
 * could not be translated keep their original HTML and are counted in
 * `stats.failedUnits`.
 */
export async function translateHtml(
  html: string,
  {
    locale,
    translate,
    memory,
    extract: extractOptions,
    batchChars = 8000,
    batchUnits = 80,
    batchConcurrency = 3,
    inFlight = new Map(),
  }: TranslateHtmlOptions,
): Promise<{ html: string; stats: PageStats }> {
  const extracted = extract(html, extractOptions);
  const stats: PageStats = { units: 0, chars: 0, newUnits: 0, newChars: 0, failedUnits: 0 };

  const sendBatch = async (entries: [string, Unit][]): Promise<void> => {
    // Short keys: the backend echoes every key, and a 64-character hash per unit costs more than the text.
    const payload = Object.fromEntries(entries.map(([, unit], n) => [`u${n}`, unit.text]));
    const most = Math.max(0, ...entries.map(([, unit]) => unit.tokens.length));
    const terms = Array.from({ length: most }, (_, n) => unitToken(n));
    // Nothing here may throw: pages that share a unit wait on this promise.
    try {
      const result = (await translate(payload, terms)) ?? {};
      entries.forEach(([key, unit], n) => {
        const translated = result[`u${n}`];
        // A translation that is blank or lost a markup token is never stored: it would be reused forever.
        if (typeof translated === 'string' && translated.trim() !== '' && tokensIntact(unit, translated)) {
          memory.set(key, translated);
        }
      });
    } catch {
      // The units stay untranslated; the retry pass or the next run sends them again.
    }
  };

  /** Sends the units nobody has translated or is translating; returns when all of `units` are settled. */
  const settle = async (units: Unit[], count: boolean): Promise<void> => {
    const mine = new Map<string, Unit>();
    const waits = new Set<Promise<void>>();
    for (const unit of units) {
      const key = memoryKey(locale, unit.text);
      if (memory.get(key) !== undefined || mine.has(key)) continue;
      const running = inFlight.get(key);
      if (running) waits.add(running);
      else mine.set(key, unit);
    }
    const queue = toBatches([...mine], batchChars, batchUnits);
    const workers = Array.from({ length: Math.min(batchConcurrency, queue.length) }, async () => {
      for (let batch = queue.shift(); batch; batch = queue.shift()) await sendBatch(batch);
    });
    // The keys are released as soon as this page's own batches settle, not
    // after it has also waited on other pages: a page that arrives in between
    // must send a unit that failed here, not wait on a finished attempt.
    const done: Promise<void> = Promise.all(workers)
      .then(() => undefined)
      .finally(() => {
        for (const key of mine.keys()) if (inFlight.get(key) === done) inFlight.delete(key);
      });
    for (const [key, unit] of mine) {
      inFlight.set(key, done);
      if (count) {
        stats.newUnits++;
        stats.newChars += unit.text.length;
      }
    }
    await Promise.all([done, ...waits]);
  };

  for (const unit of extracted.units) {
    stats.units++;
    stats.chars += unit.text.length;
  }
  await settle(extracted.units, true);
  // One more attempt for whatever failed (a dropped call, a damaged token).
  const missing = extracted.units.filter((unit) => memory.get(memoryKey(locale, unit.text)) === undefined);
  if (missing.length > 0) await settle(missing, false);

  const translations = extracted.units.map((unit) => {
    const translated = memory.get(memoryKey(locale, unit.text));
    if (translated === undefined) stats.failedUnits++;
    return translated;
  });
  return { html: reconstruct(extracted, translations), stats };
}
