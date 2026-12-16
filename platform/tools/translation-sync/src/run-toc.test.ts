import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BackendName } from '@mongodb-docs/translation-service';
import { runToc, type TocRunOptions } from './run-toc.js';
import { TOC_MEMORY_PATH, TOC_PATH, type TocTranslateFn } from './toc.js';

function fixture(toc?: unknown): TocRunOptions {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'run-toc-'));
  const sourceRoot = path.join(base, 'source');
  const targetRoot = path.join(base, 'target');
  fs.mkdirSync(targetRoot, { recursive: true });
  if (toc !== undefined) {
    fs.mkdirSync(path.join(sourceRoot, 'table-of-contents'), { recursive: true });
    fs.writeFileSync(path.join(sourceRoot, TOC_PATH), JSON.stringify(toc));
  }
  return { sourceRoot, targetRoot, locale: 'es', mode: 'incremental', dryRun: false };
}

const esFn: TocTranslateFn = async (payload) => ({
  translations: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, `es:${v}`])),
  errors: {},
});

describe('runToc', () => {
  it('translates the TOC and writes it and its memory to the target', async () => {
    const options = fixture([{ label: 'Overview', url: '/docs/x' }]);
    const { toc, failures } = await runToc(options, { tocTranslateFn: esFn });

    expect(toc).toMatchObject({ status: 'synced', translated: 1 });
    expect(failures).toEqual([]);
    expect(JSON.parse(fs.readFileSync(path.join(options.targetRoot, TOC_PATH), 'utf8'))).toEqual([
      { label: 'es:Overview', url: '/docs/x' },
    ]);
    expect(fs.existsSync(path.join(options.targetRoot, TOC_MEMORY_PATH))).toBe(true);
  });

  it('does not touch the MDX or the manifest', async () => {
    const options = fixture([{ label: 'Overview' }]);
    fs.mkdirSync(path.join(options.sourceRoot, 'content-mdx/voyageai'), { recursive: true });
    fs.writeFileSync(path.join(options.sourceRoot, 'content-mdx/voyageai/index.mdx'), '# Hello');
    await runToc(options, { tocTranslateFn: esFn });

    expect(fs.readdirSync(options.targetRoot)).toEqual(['table-of-contents']);
  });

  it('reuses what the target already has in incremental mode', async () => {
    const options = fixture([{ label: 'Overview' }]);
    await runToc(options, { tocTranslateFn: esFn });
    const calls: unknown[] = [];
    const second = await runToc(options, {
      tocTranslateFn: async (payload, terms) => {
        calls.push(payload);
        return esFn(payload, terms);
      },
    });

    expect(second.toc).toMatchObject({ translated: 0, reused: 1 });
    expect(calls).toEqual([]);
  });

  it('reports string failures as one failure entry', async () => {
    const options = fixture([{ label: 'Overview' }, { label: 'Get Started' }]);
    const failing: TocTranslateFn = async (payload) => ({
      translations: Object.fromEntries(Object.keys(payload).map((k) => [k, null])),
      errors: Object.fromEntries(Object.keys(payload).map((k) => [k, 'TRANSLATION_FAILED: boom'])),
    });
    const { failures } = await runToc(options, { tocTranslateFn: failing });

    expect(failures).toEqual([
      { file: TOC_PATH, error: '2 strings failed to translate; first: "Get Started" TRANSLATION_FAILED: boom' },
    ]);
  });

  it('records an unreadable TOC as a failure', async () => {
    const { failures } = await runToc(fixture({ not: 'an array' }), { tocTranslateFn: esFn });

    expect(failures).toEqual([{ file: TOC_PATH, error: `${TOC_PATH} must be a JSON array of TOC items` }]);
  });

  it('skips quietly when the source has no TOC', async () => {
    const { toc, failures } = await runToc(fixture(), { tocTranslateFn: esFn });

    expect(toc.status).toBe('skipped');
    expect(failures).toEqual([]);
  });

  it('writes nothing on a dry run', async () => {
    const options = { ...fixture([{ label: 'Overview' }]), dryRun: true };
    const { toc } = await runToc(options, { tocTranslateFn: esFn });

    expect(toc.translated).toBe(1);
    expect(fs.existsSync(path.join(options.targetRoot, TOC_PATH))).toBe(false);
  });

  it('records usage when it owns the backend', async () => {
    const options = { ...fixture([{ label: 'Overview' }]), backend: BackendName.Stub };
    const { usage, toc } = await runToc(options);

    expect(toc.translated).toBe(1);
    expect(usage?.calls).toBeGreaterThan(0);
  });

  it('omits usage when the translate function is injected', async () => {
    const { usage } = await runToc(fixture([{ label: 'Overview' }]), { tocTranslateFn: esFn });

    expect(usage).toBeUndefined();
  });
});
