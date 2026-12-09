import { describe, expect, it } from "@jest/globals";
import { OpenAiBackend } from "../../../../src/backends/llm/openai/backend.js";
import { BackendError } from "../../../../src/backends/errors.js";
import type { OpenAiConfig } from "../../../../src/backends/llm/openai/config.js";
import type { Transport } from "../../../../src/backends/llm/transport.js";
import type { TranslationBatchRequest } from "../../../../src/types.js";

// Deliberately non-default model (see OPENAI_DEFAULTS): a builder that
// hardcoded the default would fail the meta.model assertion.
const config: OpenAiConfig = {
  endpoint: "https://example.test/v1/responses",
  model: "gpt-test-model",
  apiKey: "secret",
  timeoutMs: 30000,
};

function batch(
  items: Array<{ key: string; text: string }>,
): TranslationBatchRequest {
  return {
    source_locale: "en",
    target_locale: "es",
    content_type: "platform_strings",
    items,
    term_sheet: [],
    backend_preferences: { provider: "auto", model: "auto" },
  };
}

function okTransport(translations: Record<string, string>): Transport {
  const inner = JSON.stringify({
    translations: Object.entries(translations).map(([key, value]) => ({
      key,
      value,
    })),
  });
  const raw = JSON.stringify({
    output: [
      { type: "message", content: [{ type: "output_text", text: inner }] },
    ],
  });
  return async () => ({ ok: true, status: 200, text: async () => raw });
}

describe("OpenAiBackend", () => {
  it("returns ok items and reports provider/model meta", async () => {
    const backend = new OpenAiBackend({
      config,
      transport: okTransport({ docs_home: "Inicio" }),
    });
    const result = await backend.translateBatch(
      batch([{ key: "docs_home", text: "Home" }]),
    );
    expect(result.items).toEqual([
      { key: "docs_home", status: "ok", text: "Inicio" },
    ]);
    expect(result.meta).toEqual({ provider: "openai", model: "gpt-test-model" });
  });

  it("reports the provider-reported usage in meta", async () => {
    const inner = JSON.stringify({
      translations: [{ key: "a", value: "A" }],
    });
    const raw = JSON.stringify({
      output_text: inner,
      usage: { input_tokens: 100, output_tokens: 40 },
    });
    const transport: Transport = async () => ({
      ok: true,
      status: 200,
      text: async () => raw,
    });
    const backend = new OpenAiBackend({ config, transport });
    const result = await backend.translateBatch(batch([{ key: "a", text: "A" }]));
    expect(result.meta.usage).toEqual({ input: 100, output: 40 });
  });

  it("reports attempts on the usage when the transport retried", async () => {
    const inner = JSON.stringify({
      translations: [{ key: "a", value: "A" }],
    });
    const raw = JSON.stringify({
      output_text: inner,
      usage: { input_tokens: 100, output_tokens: 40 },
    });
    const transport: Transport = async () => ({
      ok: true,
      status: 200,
      text: async () => raw,
      attempts: 2,
    });
    const backend = new OpenAiBackend({ config, transport });
    const result = await backend.translateBatch(batch([{ key: "a", text: "A" }]));
    expect(result.meta.usage).toEqual({
      input: 100,
      output: 40,
      attempts: 2,
    });
  });

  it("reports attempts even when the provider sent no usage block", async () => {
    const raw = JSON.stringify({
      output: [
        { type: "message", content: [{ type: "output_text", text: JSON.stringify({ translations: [{ key: "a", value: "A" }] }) }] },
      ],
    });
    const transport: Transport = async () => ({
      ok: true,
      status: 200,
      text: async () => raw,
      attempts: 2,
    });
    const backend = new OpenAiBackend({ config, transport });
    const result = await backend.translateBatch(batch([{ key: "a", text: "A" }]));
    expect(result.meta.usage).toEqual({ input: 0, output: 0, attempts: 2 });
  });

  it("omits keys the model did not return (validate-output flags them)", async () => {
    const backend = new OpenAiBackend({
      config,
      transport: okTransport({ a: "A" }),
    });
    const result = await backend.translateBatch(
      batch([
        { key: "a", text: "A" },
        { key: "b", text: "B" },
      ]),
    );
    expect(result.items.map((item) => item.key)).toEqual(["a"]);
  });

  it("sends endpoint, api-key header, and JSON body to the transport", async () => {
    let seenUrl = "";
    let seenHeaders: Record<string, string> = {};
    const transport: Transport = async (req) => {
      seenUrl = req.url;
      seenHeaders = req.headers;
      return okTransport({ a: "A" })(req);
    };
    const backend = new OpenAiBackend({ config, transport });
    await backend.translateBatch(batch([{ key: "a", text: "A" }]));
    expect(seenUrl).toBe(config.endpoint);
    expect(seenHeaders["api-key"]).toBe("secret");
    expect(seenHeaders["Content-Type"]).toBe("application/json");
  });

  it("throws provider_http_error on a non-2xx response", async () => {
    const transport: Transport = async () => ({
      ok: false,
      status: 503,
      text: async () => "unavailable",
    });
    const backend = new OpenAiBackend({ config, transport });
    try {
      await backend.translateBatch(batch([{ key: "a", text: "A" }]));
      throw new Error("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(BackendError);
      expect((err as BackendError).reason).toBe("provider_http_error");
      expect((err as BackendError).status).toBe(503);
    }
  });
});
