import { describe, expect, it } from 'vitest';
import { StubBackend, type TranslationBackend, type Usage } from '@mongodb-docs/translation-service';
import { RebuildError } from 'translation-mdx-adapter';
import { makeTranslateFn, meterBackend, translateMdxFile } from './batch.js';

const MDX = `---
description: Connect to a cluster.
---

# Connect

Use \`mongosh\` to connect.
`;

const INLINE_MARKUP = '# Setup\n\nClick **Save** to apply the **shard key**.\n';

describe('meterBackend', () => {
  it('records the usage each call reported and forwards the result unchanged', async () => {
    const seen: Array<Usage | undefined> = [];
    const metered = meterBackend(new StubBackend(), (usage) => seen.push(usage));

    const result = await metered.translateBatch({
      source_locale: 'en-us',
      target_locale: 'es',
      content_type: 'platform_strings',
      items: [{ key: 'a', text: 'Hello world' }],
      term_sheet: [],
      backend_preferences: { provider: 'auto', model: 'auto' },
    });

    expect(result.items).toEqual([{ key: 'a', status: 'ok', text: '[es] Hello world' }]);
    expect(seen).toEqual([{ input: expect.any(Number), output: expect.any(Number) }]);
    expect(seen[0]!.input).toBeGreaterThan(0);
  });

  it('reports nothing for backends that report no usage', async () => {
    const seen: Array<Usage | undefined> = [];
    const bare: TranslationBackend = {
      name: 'bare',
      async translateBatch(batch) {
        return {
          items: batch.items.map((item) => ({ key: item.key, status: 'ok' as const, text: item.text })),
          meta: { provider: 'bare', model: 'bare-1' },
        };
      },
    };
    await meterBackend(bare, (usage) => seen.push(usage)).translateBatch({
      source_locale: 'en-us',
      target_locale: 'es',
      content_type: 'platform_strings',
      items: [{ key: 'a', text: 'x' }],
      term_sheet: [],
      backend_preferences: { provider: 'auto', model: 'auto' },
    });
    expect(seen).toEqual([undefined]);
  });
});

describe('translateMdxFile', () => {
  it('translates a document through the adapter and preserves markup', async () => {
    const backend = new StubBackend();
    const out = await translateMdxFile(MDX, backend, 'es');
    expect(out).not.toBe(MDX);
    expect(out).toContain('`mongosh`');
    expect(out).toContain('# ');
  });

  it('throws when a key fails so the caller can isolate the file', async () => {
    const backend = new StubBackend({
      errorFor: { a: { code: 'TRANSLATION_FAILED', message: 'boom' } },
    });
    const fn = makeTranslateFn(backend, 'es');
    await expect(fn({ a: 'Hello' }, [])).rejects.toThrow(/failed/);
  });

  it('signals a dropped placeholder token as the adapter retryable error', async () => {
    const backend = new StubBackend({
      errorFor: { a: { code: 'PLACEHOLDER_RESTORATION_FAILED', message: 'token dropped' } },
    });
    const fn = makeTranslateFn(backend, 'es');
    await expect(fn({ a: 'Hello' }, [])).rejects.toBeInstanceOf(RebuildError);
  });

  it('recovers a file when the backend drops an inline token on the first pass', async () => {
    let calls = 0;
    const dropping: TranslationBackend = {
      name: 'dropping',
      async translateBatch(batch) {
        calls++;
        return {
          items: batch.items.map((item) => ({
            key: item.key,
            status: 'ok' as const,
            text: calls === 1 ? item.text.replace(/__PROT\d+__/g, '') : item.text,
          })),
          meta: { provider: 'dropping', model: 'dropping-1' },
        };
      },
    };

    const out = await translateMdxFile(INLINE_MARKUP, dropping, 'es');

    expect(calls).toBe(2);
    expect(out).toBe(INLINE_MARKUP);
  });
});
