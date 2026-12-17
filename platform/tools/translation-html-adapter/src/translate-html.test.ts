import { describe, expect, it } from 'vitest';
import { translateHtml, type TranslateFn } from './translate-html.js';

const es = 'es';
const upper: TranslateFn = async (payload) =>
  Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, v.toUpperCase()]));

const counting = (inner: TranslateFn) => {
  const sent: string[] = [];
  const fn: TranslateFn = (payload, terms) => {
    sent.push(...Object.values(payload));
    return inner(payload, terms);
  };
  return { fn, sent };
};

describe('translateHtml', () => {
  it('translates text and keeps markup', async () => {
    const { html, stats } = await translateHtml(
      '<html><head></head><body><p>See <a href="/docs/x">the doc</a>.</p></body></html>',
      { locale: es, translate: upper, memory: new Map() },
    );
    expect(html).toBe('<html><head></head><body><p>SEE <a href="/docs/x">THE DOC</a>.</p></body></html>');
    expect(stats).toMatchObject({ units: 1, newUnits: 1, failedUnits: 0 });
  });

  it('leaves what the caller protects untranslated', async () => {
    const { html } = await translateHtml('<p>List <span class="path">all clusters</span> here.</p>', {
      locale: es,
      translate: upper,
      memory: new Map(),
      extract: { protectedClasses: ['path'] },
    });
    expect(html).toBe('<p>LIST <span class="path">all clusters</span> HERE.</p>');
  });

  it('sends a repeated sentence once, and nothing on a second page that reuses it', async () => {
    const memory = new Map<string, string>();
    const { fn, sent } = counting(upper);
    const first = await translateHtml('<p id="a">Same text.</p><p id="b">Same text.</p><p>Other text.</p>', {
      locale: es,
      translate: fn,
      memory,
    });
    expect(sent).toEqual(['Same text.', 'Other text.']);
    expect(first.stats).toMatchObject({ units: 3, newUnits: 2 });

    const second = await translateHtml('<li class="z">Same text.</li>', {
      locale: es,
      translate: fn,
      memory,
    });
    expect(sent).toHaveLength(2);
    expect(second.html).toBe('<li class="z">SAME TEXT.</li>');
    expect(second.stats).toMatchObject({ units: 1, newUnits: 0 });
  });

  it('keeps a memory per locale', async () => {
    const memory = new Map<string, string>();
    await translateHtml('<p>Some text.</p>', {
      locale: es,
      translate: upper,
      memory,
    });
    const { fn, sent } = counting(upper);
    await translateHtml('<p>Some text.</p>', {
      locale: 'pt-br',
      translate: fn,
      memory,
    });
    expect(sent).toEqual(['Some text.']);
  });

  it('serves English for a failed or damaged unit and does not remember it', async () => {
    const memory = new Map<string, string>();
    const broken: TranslateFn = async (payload) =>
      Object.fromEntries(
        Object.entries(payload).map(([k, v]) => [k, v.startsWith('Fails') ? null : v.replace(/T0/, '')]),
      );
    const source = '<p>Fails outright.</p><p>Loses <b>a tag</b> here.</p>';
    const { html, stats } = await translateHtml(source, {
      locale: es,
      translate: broken,
      memory,
    });
    expect(html).toBe(source);
    expect(stats.failedUnits).toBe(2);
    expect(memory.size).toBe(0);
  });

  it('retries a failed unit once', async () => {
    let calls = 0;
    const flaky: TranslateFn = async (payload) => {
      calls++;
      if (calls === 1) throw new Error('network');
      return upper(payload, []);
    };
    const { html, stats } = await translateHtml('<p>Try again.</p>', {
      locale: es,
      translate: flaky,
      memory: new Map(),
    });
    expect(html).toBe('<p>TRY AGAIN.</p>');
    expect(stats).toMatchObject({ newUnits: 1, failedUnits: 0 });
    expect(calls).toBe(2);
  });

  it('sends a unit once when two pages need it at the same time', async () => {
    const memory = new Map<string, string>();
    const inFlight = new Map<string, Promise<void>>();
    const sent: string[] = [];
    const slow: TranslateFn = async (payload) => {
      sent.push(...Object.values(payload));
      await new Promise((resolve) => setTimeout(resolve, 20));
      return upper(payload, []);
    };
    const options = { locale: es, translate: slow, memory, inFlight };
    const [a, b] = await Promise.all([
      translateHtml('<p>Shared text.</p><p>Only in A.</p>', options),
      translateHtml('<li>Shared text.</li><li>Only in B.</li>', options),
    ]);
    expect(sent.sort()).toEqual(['Only in A.', 'Only in B.', 'Shared text.']);
    expect(a.html).toBe('<p>SHARED TEXT.</p><p>ONLY IN A.</p>');
    expect(b.html).toBe('<li>SHARED TEXT.</li><li>ONLY IN B.</li>');
    expect(inFlight.size).toBe(0);
  });

  it('resends a unit another page failed on, even while that page is still waiting', async () => {
    const memory = new Map<string, string>();
    const inFlight = new Map<string, Promise<void>>();
    let releaseSlow = () => {};
    const slowGate = new Promise<void>((resolve) => {
      releaseSlow = resolve;
    });
    let sharedCalls = 0;
    const fn: TranslateFn = async (payload) => {
      const out: Record<string, string | null> = {};
      for (const [k, v] of Object.entries(payload)) {
        if (v === 'Slow text.') await slowGate;
        // Every attempt the first page makes at the shared unit fails.
        out[k] = v === 'Shared text.' && ++sharedCalls <= 2 ? null : v.toUpperCase();
      }
      return out;
    };
    const options = { locale: es, translate: fn, memory, inFlight, batchUnits: 1 };

    // B holds "Slow text."; A sends "Shared text." (which fails) and then waits on B.
    const b = translateHtml('<p>Slow text.</p>', options);
    const a = translateHtml('<p>Shared text.</p><p>Slow text.</p>', options);
    await new Promise((resolve) => setTimeout(resolve, 10));

    // C needs only the shared unit. A's failed attempt must not stand in for it.
    const c = await translateHtml('<li>Shared text.</li>', options);
    expect(c.html).toBe('<li>SHARED TEXT.</li>');
    expect(c.stats.failedUnits).toBe(0);

    releaseSlow();
    await Promise.all([a, b]);
    expect(inFlight.size).toBe(0);
  });

  it('treats a batch that returns nothing as failed, for every page waiting on it', async () => {
    const inFlight = new Map<string, Promise<void>>();
    const memory = new Map<string, string>();
    const nothing = (async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return null;
    }) as unknown as TranslateFn;
    const options = { locale: es, translate: nothing, memory, inFlight };
    const [a, b] = await Promise.all([
      translateHtml('<p>Shared text.</p>', options),
      translateHtml('<li>Shared text.</li>', options),
    ]);
    expect(a.html).toBe('<p>Shared text.</p>');
    expect(b.html).toBe('<li>Shared text.</li>');
    expect(a.stats.failedUnits).toBe(1);
    expect(b.stats.failedUnits).toBe(1);
    expect(inFlight.size).toBe(0);
  });

  it('counts a unit as failed when the memory cannot store it', async () => {
    const memory = {
      get: () => undefined,
      set: () => {
        throw new Error('disk full');
      },
    };
    const { html, stats } = await translateHtml('<p>Some text.</p>', { locale: es, translate: upper, memory });
    expect(html).toBe('<p>Some text.</p>');
    expect(stats.failedUnits).toBe(1);
  });

  it.each([
    ['empty', ''],
    ['whitespace-only', ' \n\t '],
  ])('does not remember a translation that is %s', async (_name, blank) => {
    const memory = new Map<string, string>();
    let calls = 0;
    const fn: TranslateFn = async (payload) => {
      calls++;
      return Object.fromEntries(Object.keys(payload).map((k) => [k, blank]));
    };
    const { html, stats } = await translateHtml('<p>Plain text.</p>', { locale: es, translate: fn, memory });
    expect(html).toBe('<p>Plain text.</p>');
    expect(stats.failedUnits).toBe(1);
    expect(memory.size).toBe(0);
    expect(calls).toBe(2);
  });

  it('uses short keys, not hashes, in the payload', async () => {
    const keys: string[] = [];
    const fn: TranslateFn = async (payload) => {
      keys.push(...Object.keys(payload));
      return upper(payload, []);
    };
    await translateHtml('<p>One thing.</p><p>Another thing.</p>', { locale: es, translate: fn, memory: new Map() });
    expect(keys).toEqual(['u0', 'u1']);
  });

  it('splits work into batches', async () => {
    const calls: number[] = [];
    const fn: TranslateFn = async (payload) => {
      calls.push(Object.keys(payload).length);
      return upper(payload, []);
    };
    const html = Array.from({ length: 5 }, (_, i) => `<p>Sentence number ${'x'.repeat(i + 1)}.</p>`).join('');
    await translateHtml(html, {
      locale: es,
      translate: fn,
      memory: new Map(),
      batchUnits: 2,
    });
    expect(calls).toEqual([2, 2, 1]);
  });
});
