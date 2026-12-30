/**
 * Pre-translates one Bump doc (its page, lazy fragments and deep-link pages)
 * and writes the result to a store b2k can serve from.
 *
 *   pnpm sync --doc /docs/api/doc/atlas-admin-api-v2 --locale es --out ./out
 *
 * The default backend is `stub`, which calls no provider. See README.md.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  BackendName,
  createAnthropicBackend,
  createBackend,
  createOpenAiBackend,
  isBackendName,
  translate,
  type TranslationBackend,
  type Usage,
} from '@mongodb-docs/translation-service';
import { translateHtml, type PageStats, type TranslateFn } from 'translation-html-adapter';
import { BUMP_EXTRACT_OPTIONS } from './bump.js';
import { fetchEnglish, fragmentPaths, sourceHash } from './crawl.js';
import { applyFixups, type Locale } from './fixups.js';
import { openObjects } from './s3.js';
import { PageStore, StoredMemory, objectName, type PageKey } from './store.js';

const LOCALES: Record<string, Locale> = {
  es: { param: 'es', htmlLang: 'es' },
  'pt-br': { param: 'pt-br', htmlLang: 'pt-BR' },
  'zh-cn': { param: 'zh-cn', htmlLang: 'zh-CN' },
  'ko-kr': { param: 'ko-kr', htmlLang: 'ko-KR' },
  'ja-jp': { param: 'ja-jp', htmlLang: 'ja-JP' },
};

/** A whole number of at least `min`, or undefined (after printing why). */
function wholeNumber(flag: string, value: string, min: number): number | undefined {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min) {
    console.error(`${flag} must be a whole number of at least ${min}, got: ${value}`);
    return undefined;
  }
  return n;
}
const positiveInt = (flag: string, value: string) => wholeNumber(flag, value, 1);
const nonNegativeInt = (flag: string, value: string) => wholeNumber(flag, value, 0);

function selectBackend(name: BackendName, model: string | undefined): TranslationBackend {
  if (name === BackendName.Anthropic) return createAnthropicBackend({ model });
  if (name === BackendName.OpenAI) return createOpenAiBackend({ model });
  return createBackend(name);
}

interface Job extends PageKey {
  /** Path and query to fetch. */
  url: string;
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      origin: { type: 'string', default: 'https://www.mongodb.com' },
      doc: { type: 'string' },
      locale: { type: 'string', multiple: true },
      out: { type: 'string' },
      backend: { type: 'string', default: 'stub' },
      model: { type: 'string' },
      // Deep-link pages to build: a number, or `all`.
      'full-pages': { type: 'string', default: '0' },
      // Most fragments to process (for trial runs).
      limit: { type: 'string' },
      concurrency: { type: 'string', default: '6' },
      // Keeps every English page fetched, and reads from there first on later runs.
      'english-cache': { type: 'string' },
      // With --english-cache: use only cached pages and never fetch.
      offline: { type: 'boolean', default: false },
    },
  });
  if (!values.doc || !values.out || !values.locale?.length) {
    console.error(
      'usage: pnpm sync --doc <path> --locale <code> [--locale ...] --out <dir> [--backend stub|openai|anthropic|aws-translate] [--model <name>] [--full-pages <n>|all] [--limit <n>]',
    );
    return 1;
  }
  if (!isBackendName(values.backend)) {
    console.error(`Unknown backend: ${values.backend}`);
    return 1;
  }
  // Check everything up front, so a typo fails before any translation is paid for.
  const locales: Locale[] = [];
  for (const code of values.locale) {
    const locale = LOCALES[code.toLowerCase()];
    if (!locale) {
      console.error(`Unsupported locale: ${code} (supported: ${Object.keys(LOCALES).join(', ')})`);
      return 1;
    }
    locales.push(locale);
  }
  const concurrency = positiveInt('--concurrency', values.concurrency);
  const limit = values.limit === undefined ? undefined : positiveInt('--limit', values.limit);
  const fullPages = values['full-pages'] === 'all' ? Infinity : nonNegativeInt('--full-pages', values['full-pages']);
  if (concurrency === undefined || fullPages === undefined || (values.limit !== undefined && limit === undefined)) {
    return 1;
  }
  const backend = selectBackend(values.backend, values.model);
  const objects = openObjects(values.out);
  console.log(`store: ${objects.describe()}`);
  const usage: Usage = { input: 0, output: 0 };
  /** Units the service could not translate, by error code. The first of each code is printed. */
  const errorCounts = new Map<string, number>();
  let failedPages = 0;

  /** English HTML for a page: from the cache when there is one, otherwise fetched (and cached). */
  const english = async (job: Job): Promise<string | undefined> => {
    const cacheDir = values['english-cache'];
    const file = cacheDir ? join(cacheDir, objectName({ ...job, locale: 'en' })) : undefined;
    if (file && existsSync(file)) return readFileSync(file, 'utf8');
    if (values.offline) return undefined;
    const html = await fetchEnglish(values.origin, job.url, job.partial);
    if (file) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, html);
    }
    return html;
  };

  for (const locale of locales) {
    const memory = await StoredMemory.open(objects, locale.param);
    const store = await PageStore.open(objects, locale.param);
    const translateFn: TranslateFn = async (payload, nonTranslatableTerms) => {
      let res;
      try {
        res = await translate(
          {
            source_locale: 'en-us',
            target_locale: locale.param,
            content_type: 'platform_strings',
            payload,
            non_translatable_terms: nonTranslatableTerms,
          },
          { backend },
        );
      } catch (error) {
        // translateHtml swallows this and leaves the units in English; count and print it here so it is not silent.
        const code = (error as Error).name || 'THROWN';
        const count = errorCounts.get(code) ?? 0;
        errorCounts.set(code, count + 1);
        if (count === 0) console.error(`first ${code}: ${(error as Error).message}`);
        throw error;
      }
      usage.input += res.meta.usage?.input ?? 0;
      usage.output += res.meta.usage?.output ?? 0;
      for (const error of Object.values(res.errors)) {
        const count = errorCounts.get(error.code) ?? 0;
        errorCounts.set(error.code, count + 1);
        if (count === 0) console.error(`first ${error.code}: ${error.message}`);
      }
      return res.translations;
    };

    const totals: PageStats = {
      units: 0,
      chars: 0,
      newUnits: 0,
      newChars: 0,
      failedUnits: 0,
    };
    let translated = 0;
    let skipped = 0;
    let discarded = 0;
    const inFlight = new Map<string, Promise<void>>();

    const run = async (job: Job, fetched?: string): Promise<void> => {
      try {
        const html = fetched ?? (await english(job));
        if (html === undefined) return; // offline and not cached
        const hash = sourceHash(html);
        if (store.isCurrent(job, hash)) {
          skipped++;
          return;
        }
        const result = await translateHtml(html, {
          locale: locale.param,
          extract: BUMP_EXTRACT_OPTIONS,
          translate: translateFn,
          memory,
          inFlight,
        });
        // What was sent to the provider is spend, whether or not the page is kept.
        totals.newUnits += result.stats.newUnits;
        totals.newChars += result.stats.newChars;
        // Every unit failed (a backend outage, say): writing the page would serve English under the locale.
        if (result.stats.units > 0 && result.stats.failedUnits === result.stats.units) {
          discarded++;
          throw new Error(`all ${result.stats.units} units failed to translate; page not written`);
        }
        totals.units += result.stats.units;
        totals.chars += result.stats.chars;
        totals.failedUnits += result.stats.failedUnits;
        // A page with units left in English is stored but not marked current, so the next run retries it.
        await store.put(job, applyFixups(result.html, locale), result.stats.failedUnits === 0 ? hash : '');
        translated++;
        // Checkpoint, so an interrupted run keeps what it has paid for.
        if (translated % 20 === 0) {
          await memory.save();
          await store.save();
          console.log(
            `${locale.param}: ${translated} pages written so far, memory holds ${memory.size.toLocaleString()} units`,
          );
        }
      } catch (error) {
        failedPages++;
        console.error(
          `FAILED ${locale.param}${job.pathname}${job.partial ? ' (fragment)' : ''}: ${(error as Error).message}`,
        );
      }
    };

    // The doc page goes first: it lists the fragments and seeds the memory.
    const docPath = new URL(values.doc, values.origin).pathname;
    const docJob: Job = { locale: locale.param, pathname: docPath, partial: false, url: docPath };
    const docHtml = await english(docJob);
    if (docHtml === undefined) {
      console.error(`The doc page is not in the English cache: ${docPath}`);
      return 1;
    }
    await run(docJob, docHtml);

    let fragments = fragmentPaths(docHtml);
    if (limit !== undefined) fragments = fragments.slice(0, limit);
    const jobs: Job[] = fragments.map((url) => ({
      locale: locale.param,
      pathname: new URL(url, values.origin).pathname,
      partial: true,
      url,
    }));
    // Fragments before deep-link pages, so each deep link finds its fragment's units in memory.
    const deepLinks = jobs
      .filter((job) => job.pathname !== docPath)
      .slice(0, fullPages)
      .map((job) => ({ ...job, partial: false, url: job.pathname }));

    for (const group of [jobs, deepLinks]) {
      const queue = [...group];
      await Promise.all(
        Array.from({ length: concurrency }, async () => {
          for (let job = queue.shift(); job; job = queue.shift()) await run(job);
        }),
      );
    }

    await memory.save();
    await store.save();
    console.log(
      `${locale.param}: ${translated} pages written, ${skipped} unchanged, ` +
        `${totals.units.toLocaleString()} units (${totals.chars.toLocaleString()} chars) on written pages, ` +
        `${totals.newUnits.toLocaleString()} units (${totals.newChars.toLocaleString()} chars) sent to ${
          backend.name
        }, ` +
        `${totals.failedUnits.toLocaleString()} left in English, memory holds ${memory.size.toLocaleString()} units` +
        (discarded > 0 ? `, ${discarded} pages discarded (all units failed)` : ''),
    );
  }
  console.log(
    `usage reported by ${backend.name}: input ${usage.input.toLocaleString()}, output ${usage.output.toLocaleString()}`,
  );
  for (const [code, count] of errorCounts) console.error(`${count} units failed with ${code}`);
  if (failedPages > 0) console.error(`${failedPages} pages failed`);
  return failedPages > 0 ? 1 : 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  },
);
