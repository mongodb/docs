import { describe, expect, it } from "@jest/globals";
import {
  MAX_PARALLEL_BATCHES,
  splitIntoBatches,
  translate,
} from "../src/translate.js";
import { RequestValidationError } from "../src/validation.js";
import { StubBackend } from "../src/backends/stub-backend.js";
import { BackendError } from "../src/backends/errors.js";
import type {
  TranslationBackend,
  TranslationBatchRequest,
} from "../src/types.js";

const request = {
  source_locale: "en",
  target_locale: "es",
  content_type: "platform_strings" as const,
  payload: {
    ask_mongodb_ai: "Ask MongoDB AI",
    docs_home: "Docs Home",
  },
  non_translatable_terms: ["MongoDB", "Compass", "Atlas", "Docs"],
};

describe("translate", () => {
  it("translates every key and restores protected terms", async () => {
    const response = await translate(request, {
      backend: new StubBackend(),
      requestId: "req_test_1",
    });
    expect(response).toEqual({
      source_locale: "en",
      target_locale: "es",
      translations: {
        ask_mongodb_ai: "[es] Ask MongoDB AI",
        docs_home: "[es] Docs Home",
      },
      errors: {},
      meta: {
        provider: "stub",
        model: "stub-v1",
        content_type: "platform_strings",
        partial_failure: false,
        request_id: "req_test_1",
        usage: { input: 14, output: 11 },
      },
    });
  });

  it("isolates a corrupted-token failure to its key (partial failure)", async () => {
    const response = await translate(
      {
        ...request,
        payload: { ...request.payload, atlas_cluster: "Atlas cluster" },
      },
      {
        backend: new StubBackend({ corruptTokensFor: ["atlas_cluster"] }),
          requestId: "req_test_2",
      },
    );
    expect(response.translations).toEqual({
      ask_mongodb_ai: "[es] Ask MongoDB AI",
      docs_home: "[es] Docs Home",
      atlas_cluster: null,
    });
    expect(response.errors["atlas_cluster"]?.code).toBe(
      "PLACEHOLDER_RESTORATION_FAILED",
    );
    expect(Object.keys(response.errors)).toEqual(["atlas_cluster"]);
    expect(response.meta.partial_failure).toBe(true);
  });

  it("isolates a per-key backend error (TRANSLATION_FAILED) to its key", async () => {
    const response = await translate(request, {
      backend: new StubBackend({
        errorFor: {
          docs_home: {
            code: "TRANSLATION_FAILED",
            message: "simulated failure",
          },
        },
      }),
    });
    expect(response.translations).toEqual({
      ask_mongodb_ai: "[es] Ask MongoDB AI",
      docs_home: null,
    });
    expect(response.errors).toEqual({
      docs_home: { code: "TRANSLATION_FAILED", message: "simulated failure" },
    });
    expect(response.meta.partial_failure).toBe(true);
  });

  it("maps an omitted backend result to MISSING_RESULT", async () => {
    const response = await translate(request, {
      backend: new StubBackend({ omitKeys: ["docs_home"] }),
    });
    expect(response.translations["docs_home"]).toBeNull();
    expect(response.errors["docs_home"]?.code).toBe("MISSING_RESULT");
    expect(response.meta.partial_failure).toBe(true);
  });

  it("throws RequestValidationError for invalid input", async () => {
    await expect(
      translate(
        { ...request, target_locale: "not a locale!" },
        { backend: new StubBackend() },
      ),
    ).rejects.toBeInstanceOf(RequestValidationError);
  });

  it("maps a whole-backend throw to per-key BACKEND_ERROR", async () => {
    const exploding: TranslationBackend = {
      name: "exploding",
      translateBatch() {
        return Promise.reject(new Error("connection refused"));
      },
    };
    const response = await translate(request, {
      backend: exploding,
    });
    expect(response.translations).toEqual({
      ask_mongodb_ai: null,
      docs_home: null,
    });
    expect(response.errors["ask_mongodb_ai"]?.code).toBe("BACKEND_ERROR");
    expect(response.errors["ask_mongodb_ai"]?.message).toContain(
      "connection refused",
    );
    expect(response.meta.partial_failure).toBe(true);
    expect(response.meta.provider).toBe("exploding");
  });

  it("maps a BackendError timeout to BACKEND_TIMEOUT for every key", async () => {
    const timingOut: TranslationBackend = {
      name: "openai",
      translateBatch() {
        return Promise.reject(
          new BackendError({
            stage: "provider",
            provider: "openai",
            reason: "provider_timeout",
            message: "timed out",
          }),
        );
      },
    };
    const response = await translate(request, {
      backend: timingOut,
    });
    expect(response.errors["ask_mongodb_ai"]?.code).toBe("BACKEND_TIMEOUT");
    expect(response.errors["docs_home"]?.code).toBe("BACKEND_TIMEOUT");
    expect(response.meta.partial_failure).toBe(true);
  });

  it("maps other backend throws to BACKEND_ERROR", async () => {
    const exploding: TranslationBackend = {
      name: "openai",
      translateBatch(): Promise<never> {
        return Promise.reject(new Error("network exploded"));
      },
    };
    const response = await translate(request, {
      backend: exploding,
    });
    expect(response.errors["ask_mongodb_ai"]?.code).toBe("BACKEND_ERROR");
  });

  it("sends the protected form to the backend, never raw terms", async () => {
    const seen: TranslationBatchRequest[] = [];
    const spy: TranslationBackend = {
      name: "spy",
      translateBatch(batch) {
        seen.push(batch);
        return new StubBackend().translateBatch(batch);
      },
    };
    await translate(request, { backend: spy });
    expect(seen[0]?.items).toEqual([
      { key: "ask_mongodb_ai", text: "Ask __PROT1__ AI" },
      { key: "docs_home", text: "__PROT1__ Home" },
    ]);
  });

  it("preserves a payload key literally named __proto__ through the full pipeline", async () => {
    // Object literal syntax can't create a real "__proto__" own property
    // (it's special-cased by JS itself), so simulate what a parsed JSON
    // request body would actually produce.
    const payload = JSON.parse(
      '{"__proto__":"Ask MongoDB AI","docs_home":"Docs Home"}',
    ) as Record<string, string>;
    const response = await translate(
      { ...request, payload },
      { backend: new StubBackend() },
    );
    expect(Object.keys(response.translations).sort()).toEqual([
      "__proto__",
      "docs_home",
    ]);
    expect(response.translations["__proto__"]).toBe("[es] Ask MongoDB AI");
    expect(response.errors).toEqual({});
  });

  it("handles an empty payload", async () => {
    const response = await translate(
      { ...request, payload: {} },
      { backend: new StubBackend() },
    );
    expect(response.translations).toEqual({});
    expect(response.errors).toEqual({});
    expect(response.meta.partial_failure).toBe(false);
  });

  // The four dropped-token failures from the pt-br bulk run (DOP-7627): each
  // is the English the sync sent and the text the model returned.
  it("accepts a protected word the translation writes out, with a warning", async () => {
    const cases: Record<
      string,
      { source: string; returned: string; translated: string; term: string; written?: string }
    > = {
      connection_string: {
        source: "connection string",
        returned: "string de conexão",
        translated: "string de conexão",
        term: "string",
      },
      public_api: {
        source: "public API",
        returned: "API pública",
        translated: "API pública",
        term: "API",
      },
      empty_strings: {
        source: "Empty strings return 0.",
        returned: "Strings vazias retornam 0.",
        translated: "Strings vazias retornam 0.",
        term: "strings",
        written: "Strings",
      },
      role_arn: {
        source:
          "Amazon Resource Name (ARN) of the role which Atlas Data Federation uses for accessing the data stores.",
        returned:
          "Amazon Resource Name (ARN) da função que o __PROT2__ usa para acessar os armazenamentos de dados.",
        translated:
          "Amazon Resource Name (ARN) da função que o Atlas Data Federation usa para acessar os armazenamentos de dados.",
        term: "Amazon",
      },
    };
    const backend: TranslationBackend = {
      name: "scripted",
      async translateBatch(batch: TranslationBatchRequest) {
        return {
          items: batch.items.map((item) => ({
            key: item.key,
            status: "ok" as const,
            text: cases[item.key]!.returned,
          })),
          meta: { provider: "scripted", model: "scripted-1" },
        };
      },
    };

    const response = await translate(
      {
        source_locale: "en",
        target_locale: "pt-br",
        content_type: "platform_strings",
        payload: Object.fromEntries(Object.entries(cases).map(([key, c]) => [key, c.source])),
      },
      { backend },
    );

    expect(response.errors).toEqual({});
    for (const [key, c] of Object.entries(cases)) {
      expect(response.translations[key]).toBe(c.translated);
      expect(response.warnings?.[key]).toMatchObject([
        {
          code: "PLACEHOLDER_WRITTEN_OUT",
          term: c.term,
          written: c.written ?? c.term,
          expected: 1,
          found: 0,
        },
      ]);
    }
  });

  describe("glossary", () => {
    const glossary = {
      nonTranslatableTerms: ["MongoDB"],
      translatableTerms: {
        access: [{ definition: "to connect to a resource", translations: { es: "acceder" } }],
      },
    };

    function spyBackend(seen: TranslationBatchRequest[]): TranslationBackend {
      return {
        name: "spy",
        translateBatch(batch) {
          seen.push(batch);
          return new StubBackend().translateBatch(batch);
        },
      };
    }

    it("protects glossary words the caller did not pass", async () => {
      const seen: TranslationBatchRequest[] = [];
      await translate(
        { source_locale: "en", target_locale: "es", payload: { intro: "MongoDB lets you access data." } },
        { backend: spyBackend(seen), glossary },
      );
      expect(seen[0]?.items).toEqual([{ key: "intro", text: "__PROT1__ lets you access data." }]);
    });

    it("still protects extra words the caller passes", async () => {
      const seen: TranslationBatchRequest[] = [];
      await translate(
        {
          source_locale: "en",
          target_locale: "es",
          payload: { intro: "MongoDB and Compass" },
          non_translatable_terms: ["Compass"],
        },
        { backend: spyBackend(seen), glossary },
      );
      expect(seen[0]?.items[0]?.text).toBe("__PROT1__ and __PROT2__");
    });

    it("puts the translatable terms found in the text on the batch", async () => {
      const seen: TranslationBatchRequest[] = [];
      await translate(
        { source_locale: "en", target_locale: "es", payload: { intro: "MongoDB lets you access data." } },
        { backend: spyBackend(seen), glossary },
      );
      expect(seen[0]?.term_sheet).toEqual([
        { term: "access", options: [{ option: "acceder", definition: "to connect to a resource" }] },
      ]);
    });

    it("sends an empty term sheet when the glossary has no translatable terms", async () => {
      const seen: TranslationBatchRequest[] = [];
      await translate(
        { source_locale: "en", target_locale: "es", payload: { intro: "access data" } },
        {
          backend: spyBackend(seen),
          glossary: { nonTranslatableTerms: [], translatableTerms: {} },
        },
      );
      expect(seen[0]?.term_sheet).toEqual([]);
    });

    const variationGlossary = {
      nonTranslatableTerms: ["Windows"],
      translatableTerms: {
        driver: [{ definition: "a client library", translations: { es: "driver" } }],
        window: [{ definition: "a screen area", translations: { es: "ventana" } }],
      },
    };

    it("puts a term matched by its plural on the batch", async () => {
      const seen: TranslationBatchRequest[] = [];
      await translate(
        { source_locale: "en", target_locale: "es", payload: { intro: "Install the drivers." } },
        { backend: spyBackend(seen), glossary: variationGlossary },
      );
      expect(seen[0]?.term_sheet).toEqual([
        { term: "driver", options: [{ option: "driver", definition: "a client library" }] },
      ]);
    });

    it("does not list a term whose plural is a non-translatable term", async () => {
      const seen: TranslationBatchRequest[] = [];
      await translate(
        { source_locale: "en", target_locale: "es", payload: { intro: "Open Windows." } },
        { backend: spyBackend(seen), glossary: variationGlossary },
      );
      expect(seen[0]?.term_sheet).toEqual([]);
    });

    it("uses the bundled glossary by default", async () => {
      const seen: TranslationBatchRequest[] = [];
      await translate(
        { source_locale: "en", target_locale: "es", payload: { intro: "MongoDB" } },
        { backend: spyBackend(seen) },
      );
      expect(seen[0]?.items[0]?.text).toBe("__PROT1__");
    });
  });

  describe("batching", () => {
    /** A payload of `count` keys, each with a `size`-character value. */
    const payloadOf = (count: number, size: number): Record<string, string> =>
      Object.fromEntries(
        Array.from({ length: count }, (_, i) => [`k${i}`, `${i}`.padEnd(size, "x")]),
      );

    /** Wraps the stub to record each call's keys and how many run at once. */
    function recording(options: ConstructorParameters<typeof StubBackend>[0] = {}) {
      const calls: TranslationBatchRequest[] = [];
      let active = 0;
      let peak = 0;
      const stub = new StubBackend(options);
      const backend: TranslationBackend = {
        name: "recording",
        async translateBatch(batch) {
          calls.push(batch);
          peak = Math.max(peak, ++active);
          await new Promise((resolve) => setTimeout(resolve, 5));
          active--;
          return stub.translateBatch(batch);
        },
      };
      return { backend, calls, peak: () => peak };
    }

    it("splits segments in order into batches within the limit", () => {
      const segments = ["a", "b", "c", "d"].map((key) => ({ key, protected_text: "x".repeat(40) }));
      expect(splitIntoBatches(segments, 100).map((b) => b.map((s) => s.key))).toEqual([
        ["a", "b"],
        ["c", "d"],
      ]);
    });

    it("gives a segment over the limit a batch of its own", () => {
      const segments = [
        { key: "a", protected_text: "short" },
        { key: "b", protected_text: "x".repeat(500) },
        { key: "c", protected_text: "short" },
      ];
      expect(splitIntoBatches(segments, 100).map((b) => b.map((s) => s.key))).toEqual([
        ["a"],
        ["b"],
        ["c"],
      ]);
    });

    it("sends a payload within the limit as one call", async () => {
      const { backend, calls } = recording();
      await translate({ ...request, payload: payloadOf(5, 100) }, { backend });
      expect(calls).toHaveLength(1);
    });

    it("splits a large payload across calls, bounded in parallel, and returns every key", async () => {
      const { backend, calls, peak } = recording();
      const payload = payloadOf(40, 50);

      // A small limit and an empty glossary keep this fast; glossary
      // matching over a realistically large payload can exceed the timeout.
      const response = await translate(
        { ...request, payload },
        {
          backend,
          maxBatchChars: 120,
          glossary: { nonTranslatableTerms: [], translatableTerms: {} },
        },
      );

      expect(calls.length).toBeGreaterThan(MAX_PARALLEL_BATCHES);
      expect(peak()).toBeLessThanOrEqual(MAX_PARALLEL_BATCHES);
      expect(Object.keys(response.translations)).toEqual(Object.keys(payload));
      expect(response.translations["k39"]).toBe(`[es] ${payload["k39"]}`);
      expect(response.errors).toEqual({});
    });

    it("sums usage across calls", async () => {
      const payload = payloadOf(4, 50);
      const whole = await translate({ ...request, payload }, { backend: new StubBackend() });
      const split = await translate(
        { ...request, payload },
        { backend: new StubBackend(), maxBatchChars: 60 },
      );
      expect(split.meta.usage?.output).toBe(whole.meta.usage?.output);
      expect(split.meta.usage?.input).toBeGreaterThan(0);
    });

    it("sends each call only the glossary terms its own segments contain", async () => {
      const { backend, calls } = recording();
      await translate(
        { ...request, payload: { a: "access the cluster", b: "x".repeat(50) } },
        {
          backend,
          maxBatchChars: 40,
          glossary: {
            nonTranslatableTerms: [],
            translatableTerms: {
              access: [{ definition: "to connect", translations: { es: "acceder" } }],
            },
          },
        },
      );
      expect(calls.map((c) => c.term_sheet.length)).toEqual([1, 0]);
    });

    it("fails only the keys of the batch whose call threw", async () => {
      let call = 0;
      const stub = new StubBackend();
      const backend: TranslationBackend = {
        name: "flaky",
        async translateBatch(batch) {
          if (++call === 2) {
            throw new BackendError({
              stage: "provider",
              provider: "flaky",
              reason: "provider_timeout",
              message: "timed out",
            });
          }
          return stub.translateBatch(batch);
        },
      };

      const response = await translate(
        { ...request, payload: payloadOf(4, 50) },
        { backend, maxBatchChars: 60 },
      );

      expect(Object.keys(response.errors)).toEqual(["k1"]);
      expect(response.errors["k1"]?.code).toBe("BACKEND_TIMEOUT");
      expect(response.translations["k0"]).toBe(`[es] ${"0".padEnd(50, "x")}`);
      expect(response.meta.model).toBe("stub-v1");
    });
  });
});
