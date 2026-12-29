import { describe, expect, it } from "@jest/globals";
import { buildResponse } from "../src/build-response.js";
import type { ProtectedSegment } from "../src/protect-segments.js";
import type { OutputCheck } from "../src/validate-output.js";
import type { ResolvedRequest } from "../src/types.js";

const request: ResolvedRequest = {
  source_locale: "en",
  target_locale: "es",
  content_type: "platform_strings",
  payload: {
    ask_mongodb_ai: "Ask MongoDB AI",
    docs_home: "Docs Home",
  },
  non_translatable_terms: ["MongoDB", "Docs"],
  backend_preferences: { provider: "auto", model: "auto" },
};

const segments: ProtectedSegment[] = [
  {
    key: "ask_mongodb_ai",
    source_text: "Ask MongoDB AI",
    source_locale: "en",
    target_locale: "es",
    content_type: "platform_strings",
    protected_terms: ["MongoDB"],
    protected_text: "Ask __PROT1__ AI",
    placeholders: { __PROT1__: "MongoDB" },
  },
  {
    key: "docs_home",
    source_text: "Docs Home",
    source_locale: "en",
    target_locale: "es",
    content_type: "platform_strings",
    protected_terms: ["Docs"],
    protected_text: "__PROT1__ Home",
    placeholders: { __PROT1__: "Docs" },
  },
];

const backendMeta = { provider: "stub", model: "stub-v1" };

describe("buildResponse", () => {
  it("restores protected terms and rebuilds the flat output", () => {
    const outcomes: OutputCheck[] = [
      { key: "ask_mongodb_ai", status: "ok", text: "Pregúntale a __PROT1__ AI" },
      { key: "docs_home", status: "ok", text: "Inicio de __PROT1__" },
    ];
    const response = buildResponse({ request, segments, outcomes, backendMeta });
    expect(response.translations).toEqual({
      ask_mongodb_ai: "Pregúntale a MongoDB AI",
      docs_home: "Inicio de Docs",
    });
    expect(response.errors).toEqual({});
    expect(response.meta.partial_failure).toBe(false);
    expect(response.source_locale).toBe("en");
    expect(response.target_locale).toBe("es");
    expect(response.meta.provider).toBe("stub");
    expect(response.meta.model).toBe("stub-v1");
    expect(response.meta.content_type).toBe("platform_strings");
  });

  it("maps failed outcomes to null + errors and sets partial_failure", () => {
    const outcomes: OutputCheck[] = [
      { key: "ask_mongodb_ai", status: "ok", text: "Pregúntale a __PROT1__ AI" },
      {
        key: "docs_home",
        status: "error",
        error: {
          code: "PLACEHOLDER_RESTORATION_FAILED",
          message: "Protected term token was modified during translation",
        },
      },
    ];
    const response = buildResponse({ request, segments, outcomes, backendMeta });
    expect(response.translations).toEqual({
      ask_mongodb_ai: "Pregúntale a MongoDB AI",
      docs_home: null,
    });
    expect(response.errors).toEqual({
      docs_home: {
        code: "PLACEHOLDER_RESTORATION_FAILED",
        message: "Protected term token was modified during translation",
      },
    });
    expect(response.meta.partial_failure).toBe(true);
  });

  it("falls back to PLACEHOLDER_RESTORATION_FAILED when restore fails", () => {
    // Outcome claims ok but the token is gone — restore() is the safety net.
    const outcomes: OutputCheck[] = [
      { key: "ask_mongodb_ai", status: "ok", text: "Pregúntale AI" },
      { key: "docs_home", status: "ok", text: "Inicio de __PROT1__" },
    ];
    const response = buildResponse({ request, segments, outcomes, backendMeta });
    expect(response.translations["ask_mongodb_ai"]).toBeNull();
    expect(response.errors["ask_mongodb_ai"]?.code).toBe(
      "PLACEHOLDER_RESTORATION_FAILED",
    );
    expect(response.translations["docs_home"]).toBe("Inicio de Docs");
  });

  it("maps a segment with no outcome to MISSING_RESULT", () => {
    const outcomes: OutputCheck[] = [
      { key: "ask_mongodb_ai", status: "ok", text: "Pregúntale a __PROT1__ AI" },
    ];
    const response = buildResponse({ request, segments, outcomes, backendMeta });
    expect(response.translations["docs_home"]).toBeNull();
    expect(response.errors["docs_home"]?.code).toBe("MISSING_RESULT");
  });

  it("preserves the request's key order in translations", () => {
    const outcomes: OutputCheck[] = [
      { key: "ask_mongodb_ai", status: "ok", text: "Pregúntale a __PROT1__ AI" },
      { key: "docs_home", status: "ok", text: "Inicio de __PROT1__" },
    ];
    const response = buildResponse({ request, segments, outcomes, backendMeta });
    expect(Object.keys(response.translations)).toEqual([
      "ask_mongodb_ai",
      "docs_home",
    ]);
  });

  it("generates a req_-prefixed request id and honors an override", () => {
    const outcomes: OutputCheck[] = [];
    const generated = buildResponse({
      request,
      segments: [],
      outcomes,
      backendMeta,
    });
    expect(generated.meta.request_id).toMatch(/^req_[0-9a-f-]{36}$/);

    const overridden = buildResponse({
      request,
      segments: [],
      outcomes,
      backendMeta,
      requestId: "req_fixed",
    });
    expect(overridden.meta.request_id).toBe("req_fixed");
  });

  it("passes backend usage through to response meta when reported", () => {
    const response = buildResponse({
      request,
      segments: [],
      outcomes: [],
      backendMeta: {
        provider: "openai",
        model: "gpt-5.5",
        usage: { input: 1200, output: 300, cache_read: 40, attempts: 2 },
      },
    });
    expect(response.meta.usage).toEqual({
      input: 1200,
      output: 300,
      cache_read: 40,
      attempts: 2,
    });
  });

  it("leaves usage absent from response meta when the backend reported none", () => {
    const response = buildResponse({
      request,
      segments: [],
      outcomes: [],
      backendMeta: { provider: "stub", model: "stub-v1" },
    });
    expect(response.meta).not.toHaveProperty("usage");
  });

  it("turns a reduced token count into a warning carrying the full source and restored translation", () => {
    const repeated: ProtectedSegment = {
      key: "genai_faq",
      source_text: "Atlas owners disable Atlas features",
      source_locale: "en",
      target_locale: "es",
      content_type: "platform_strings",
      protected_terms: ["Atlas"],
      protected_text: "__PROT1__ owners disable __PROT1__ features",
      placeholders: { __PROT1__: "Atlas" },
    };
    const response = buildResponse({
      request,
      segments: [repeated],
      outcomes: [
        {
          key: "genai_faq",
          status: "ok",
          text: "Los propietarios desactivan funciones de __PROT1__",
          reductions: [{ token: "__PROT1__", expected: 2, found: 1 }],
        },
      ],
      backendMeta: { provider: "stub", model: "stub-v1" },
    });
    expect(response.translations["genai_faq"]).toBe(
      "Los propietarios desactivan funciones de Atlas",
    );
    expect(response.errors).toEqual({});
    expect(response.meta.partial_failure).toBe(false);
    expect(response.warnings).toEqual({
      genai_faq: [
        {
          code: "PLACEHOLDER_COUNT_REDUCED",
          message: 'Protected term "Atlas" appeared 1 time(s) in the translation, down from 2',
          term: "Atlas",
          expected: 2,
          found: 1,
          source: "Atlas owners disable Atlas features",
          translated: "Los propietarios desactivan funciones de Atlas",
        },
      ],
    });
  });

  it("warns when a protected term appears more often than it was sent", () => {
    const repeated: ProtectedSegment = {
      key: "genai_faq",
      source_text: "Atlas owners disable Atlas features",
      source_locale: "en",
      target_locale: "es",
      content_type: "platform_strings",
      protected_terms: ["Atlas"],
      protected_text: "__PROT1__ owners disable __PROT1__ features",
      placeholders: { __PROT1__: "Atlas" },
    };
    const response = buildResponse({
      request,
      segments: [repeated],
      outcomes: [
        {
          key: "genai_faq",
          status: "ok",
          text: "__PROT1__ y __PROT1__ desactivan __PROT1__",
          increases: [{ token: "__PROT1__", expected: 2, found: 3 }],
        },
      ],
      backendMeta: { provider: "stub", model: "stub-v1" },
    });
    expect(response.translations["genai_faq"]).toBe("Atlas y Atlas desactivan Atlas");
    expect(response.errors).toEqual({});
    expect(response.meta.partial_failure).toBe(false);
    expect(response.warnings).toEqual({
      genai_faq: [
        {
          code: "PLACEHOLDER_COUNT_INCREASED",
          message: 'Protected term "Atlas" appeared 3 time(s) in the translation, up from 2',
          term: "Atlas",
          expected: 2,
          found: 3,
          source: "Atlas owners disable Atlas features",
          translated: "Atlas y Atlas desactivan Atlas",
        },
      ],
    });
  });

  it("keeps a written-out term as the translator wrote it, restores the rest, and warns", () => {
    const segment: ProtectedSegment = {
      key: "role_arn",
      source_text: "Amazon Resource Name of the role which Atlas uses",
      source_locale: "en",
      target_locale: "pt-br",
      content_type: "platform_strings",
      protected_terms: ["Amazon", "Atlas"],
      protected_text: "__PROT1__ Resource Name of the role which __PROT2__ uses",
      placeholders: { __PROT1__: "Amazon", __PROT2__: "Atlas" },
    };
    const response = buildResponse({
      request,
      segments: [segment],
      outcomes: [
        {
          key: "role_arn",
          status: "ok",
          text: "Amazon Resource Name da função que o __PROT2__ usa",
          writtenOut: [{ token: "__PROT1__", expected: 1, found: 0, written: "Amazon" }],
        },
      ],
      backendMeta: { provider: "stub", model: "stub-v1" },
    });
    const translated = "Amazon Resource Name da função que o Atlas usa";
    expect(response.translations["role_arn"]).toBe(translated);
    expect(response.errors).toEqual({});
    expect(response.warnings).toEqual({
      role_arn: [
        {
          code: "PLACEHOLDER_WRITTEN_OUT",
          message:
            'Protected term "Amazon" was written out by the translator as "Amazon" instead of kept as its token',
          term: "Amazon",
          expected: 1,
          found: 0,
          written: "Amazon",
          source: segment.source_text,
          translated,
        },
      ],
    });
  });

  it("omits warnings when no key had a changed token count", () => {
    const outcomes: OutputCheck[] = [
      { key: "ask_mongodb_ai", status: "ok", text: "Pregunta a __PROT1__ AI" },
    ];
    const response = buildResponse({
      request,
      segments: [segments[0]!],
      outcomes,
      backendMeta: { provider: "stub", model: "stub-v1" },
    });
    expect(response).not.toHaveProperty("warnings");
  });
});
