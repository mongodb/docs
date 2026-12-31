import { describe, expect, it } from 'vitest';
import {
  StubBackend,
  parsePricingCard,
  type PricingCard,
  type TranslationBackend,
} from '@mongodb-docs/translation-service';
import { RebuildError } from 'translation-mdx-adapter';
import { makeTocTranslateFn } from './toc.js';
import { makeTranslateFn, meterBackend, translateMdxFile, type MeteredCall } from './batch.js';

const MDX = `---
description: Connect to a cluster.
---

# Connect

Use \`mongosh\` to connect.
`;

const INLINE_MARKUP = '# Setup\n\nClick **Save** to apply the **shard key**.\n';

const card: PricingCard = parsePricingCard({
  version: 'test-1',
  source: 'test fixture',
  perMillion: { stub: { 'stub-v1': { unit: 'tokens', input: 1, output: 2 } } },
});

describe('meterBackend', () => {
  it('records the usage each call reported, prices it, and forwards the result unchanged', async () => {
    const seen: MeteredCall[] = [];
    const metered = meterBackend(new StubBackend(), (call) => seen.push(call), card);

    const result = await metered.translateBatch({
      source_locale: 'en-us',
      target_locale: 'es',
      content_type: 'platform_strings',
      items: [{ key: 'a', text: 'Hello world' }],
      term_sheet: [],
      backend_preferences: { provider: 'auto', model: 'auto' },
    });

    expect(result.items).toEqual([{ key: 'a', status: 'ok', text: '[es] Hello world' }]);
    expect(seen).toHaveLength(1);
    expect(seen[0]!.usage).toEqual({ input: expect.any(Number), output: expect.any(Number) });
    expect(seen[0]!.usage!.input).toBeGreaterThan(0);
    // The stub's reported usage prices against the injected card.
    expect(seen[0]!.cost).toEqual({
      ok: true,
      dollars: expect.any(Number),
      version: 'test-1',
    });
  });

  it('records unpriced cost for a model the card does not list', async () => {
    const seen: MeteredCall[] = [];
    const metered = meterBackend(new StubBackend({ model: 'other' }), (call) => seen.push(call), card);
    await metered.translateBatch({
      source_locale: 'en-us',
      target_locale: 'es',
      content_type: 'platform_strings',
      items: [{ key: 'a', text: 'x' }],
      term_sheet: [],
      backend_preferences: { provider: 'auto', model: 'auto' },
    });
    expect(seen[0]!.cost).toEqual({
      ok: false,
      failure: { kind: 'unpriced', reason: 'model-not-in-card' },
    });
  });

  it('records no cost for backends that report no usage', async () => {
    const seen: MeteredCall[] = [];
    const bare: TranslationBackend = {
      name: 'bare',
      async translateBatch(batch) {
        return {
          items: batch.items.map((item) => ({ key: item.key, status: 'ok' as const, text: item.text })),
          meta: { provider: 'bare', model: 'bare-1' },
        };
      },
    };
    await meterBackend(bare, (call) => seen.push(call), card).translateBatch({
      source_locale: 'en-us',
      target_locale: 'es',
      content_type: 'platform_strings',
      items: [{ key: 'a', text: 'x' }],
      term_sheet: [],
      backend_preferences: { provider: 'auto', model: 'auto' },
    });
    expect(seen).toEqual([{ usage: undefined, cost: undefined }]);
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

  it('recovers a file by splitting its wraps when the key retry drops the token too', async () => {
    let calls = 0;
    const dropping: TranslationBackend = {
      name: 'dropping',
      async translateBatch(batch) {
        calls++;
        return {
          items: batch.items.map((item) => ({
            key: item.key,
            status: 'ok' as const,
            text: calls <= 2 ? item.text.replace(/__PROT\d+__/g, '') : item.text,
          })),
          meta: { provider: 'dropping', model: 'dropping-1' },
        };
      },
    };

    const out = await translateMdxFile(INLINE_MARKUP, dropping, 'es');

    expect(calls).toBe(3);
    expect(out).toBe(INLINE_MARKUP);
  });
});

describe('translation warnings', () => {
  const repeating = (times: number): TranslationBackend => ({
    name: 'repeating',
    async translateBatch(batch) {
      return {
        items: batch.items.map((item) => ({
          key: item.key,
          status: 'ok' as const,
          text: Array(times).fill('__PROT1__').join(' y '),
        })),
        meta: { provider: 'repeating', model: 'repeating-1' },
      };
    },
  });

  it('accepts a protected term used more often than the source and reports it', async () => {
    const seen: unknown[] = [];
    const fn = makeTranslateFn(repeating(3), 'es', (warnings, meta) => seen.push({ warnings, meta }));
    const out = await fn({ a: 'Atlas and Atlas' }, ['Atlas']);
    expect(out).toEqual({ a: 'Atlas y Atlas y Atlas' });
    expect(seen).toMatchObject([
      {
        warnings: { a: [{ code: 'PLACEHOLDER_COUNT_INCREASED', term: 'Atlas', expected: 2, found: 3 }] },
        meta: { provider: 'repeating' },
      },
    ]);
  });

  it('accepts a protected term used less often than the source and reports it', async () => {
    const seen: unknown[] = [];
    const fn = makeTranslateFn(repeating(1), 'es', (warnings) => seen.push(warnings));
    await fn({ a: 'Atlas and Atlas' }, ['Atlas']);
    expect(seen).toMatchObject([{ a: [{ code: 'PLACEHOLDER_COUNT_REDUCED', expected: 2, found: 1 }] }]);
  });

  it('still fails a key whose protected term is dropped entirely, and reports nothing', async () => {
    const seen: unknown[] = [];
    const fn = makeTranslateFn(repeating(0), 'es', (warnings) => seen.push(warnings));
    await expect(fn({ a: 'Atlas and Atlas' }, ['Atlas'])).rejects.toThrow(/failed/);
    expect(seen).toEqual([]);
  });

  it('reports warnings for table-of-contents strings too', async () => {
    const seen: unknown[] = [];
    const fn = makeTocTranslateFn(repeating(3), 'es', (warnings) => seen.push(warnings));
    const res = await fn({ a: 'Atlas and Atlas' }, ['Atlas']);
    expect(res.errors).toEqual({});
    expect(seen).toMatchObject([{ a: [{ code: 'PLACEHOLDER_COUNT_INCREASED' }] }]);
  });
});

/**
 * A backend whose answer to each key is decided per call. `reply` returns the
 * text for a key, or undefined to leave the key out of the response.
 */
function scripted(reply: (call: number, item: { key: string; text: string }) => string | undefined) {
  const batches: string[][] = [];
  const backend: TranslationBackend = {
    name: 'scripted',
    async translateBatch(batch) {
      batches.push(batch.items.map((item) => item.key));
      const call = batches.length;
      return {
        items: batch.items.flatMap((item) => {
          const text = reply(call, item);
          return text === undefined ? [] : [{ key: item.key, status: 'ok' as const, text }];
        }),
        meta: { provider: 'scripted', model: 'scripted-1', usage: { input: 1, output: 1 } },
      };
    },
  };
  return { backend, batches };
}

describe('makeTranslateFn key retry', () => {
  const PAYLOAD = { a: 'Use Atlas now', b: 'Hello' };

  it('sends a key the model skipped again, alone, and uses the second answer', async () => {
    const { backend, batches } = scripted((call, item) =>
      call === 1 && item.key === 'b' ? undefined : item.text,
    );

    const out = await makeTranslateFn(backend, 'es')(PAYLOAD, ['Atlas']);

    expect(out).toEqual({ a: 'Use Atlas now', b: 'Hello' });
    expect(batches).toEqual([['a', 'b'], ['b']]);
  });

  it('retries a key whose protected-term token was dropped', async () => {
    const { backend, batches } = scripted((call, item) =>
      call === 1 ? item.text.replace(/__PROT\d+__/g, '') : item.text,
    );

    const out = await makeTranslateFn(backend, 'es')(PAYLOAD, ['Atlas']);

    expect(out).toEqual({ a: 'Use Atlas now', b: 'Hello' });
    expect(batches).toEqual([['a', 'b'], ['a']]);
  });

  it('retries a key that came back with a token that was never sent', async () => {
    const { backend, batches } = scripted((call, item) =>
      call === 1 && item.key === 'b' ? `${item.text} __PROT9__` : item.text,
    );

    const out = await makeTranslateFn(backend, 'es')(PAYLOAD, ['Atlas']);

    expect(out).toEqual({ a: 'Use Atlas now', b: 'Hello' });
    expect(batches).toEqual([['a', 'b'], ['b']]);
  });

  it('fails the file when a key fails the retry as well, after one retry only', async () => {
    const { backend, batches } = scripted((_call, item) => (item.key === 'b' ? undefined : item.text));

    await expect(makeTranslateFn(backend, 'es')(PAYLOAD, ['Atlas'])).rejects.toThrow(
      /1 of 2 keys failed; first: "b" MISSING_RESULT/,
    );
    expect(batches).toEqual([['a', 'b'], ['b']]);
  });

  it('does not retry other errors', async () => {
    let calls = 0;
    const failing: TranslationBackend = {
      name: 'failing',
      async translateBatch(batch) {
        calls++;
        return {
          items: batch.items.map((item) => ({
            key: item.key,
            status: 'error' as const,
            error: { code: 'BACKEND_ERROR' as const, message: 'boom' },
          })),
          meta: { provider: 'failing', model: 'failing-1' },
        };
      },
    };

    await expect(makeTranslateFn(failing, 'es')(PAYLOAD, [])).rejects.toThrow(/2 of 2 keys failed/);
    expect(calls).toBe(1);
  });

  it('translates a whole file when its one skipped key comes back on the retry', async () => {
    let skipped = false;
    const { backend, batches } = scripted((_call, item) => {
      if (skipped) return item.text;
      skipped = true;
      return undefined;
    });

    const out = await translateMdxFile(MDX, backend, 'es');

    expect(out).toContain('# Connect');
    expect(batches).toHaveLength(2);
    expect(batches[1]).toHaveLength(1);
  });

  it('counts the retry request in the usage the meter records', async () => {
    const seen: MeteredCall[] = [];
    const { backend } = scripted((call, item) => (call === 1 && item.key === 'b' ? undefined : item.text));

    await makeTranslateFn(meterBackend(backend, (call) => seen.push(call)), 'es')(PAYLOAD, ['Atlas']);

    expect(seen).toHaveLength(2);
  });
});
