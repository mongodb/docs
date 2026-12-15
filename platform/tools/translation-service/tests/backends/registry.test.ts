import { describe, expect, it } from "@jest/globals";
import { AnthropicBackend } from "../../src/backends/llm/anthropic/backend.js";
import { OpenAiBackend } from "../../src/backends/llm/openai/backend.js";
import {
  BACKEND_NAMES,
  BackendName,
  createBackend,
  isBackendName,
} from "../../src/backends/registry.js";
import { StubBackend } from "../../src/backends/stub-backend.js";

const env = { AI_GATEWAY_API_KEY: "secret" };

describe("createBackend", () => {
  it.each(BACKEND_NAMES)(
    "builds a backend whose name matches the registry name %s",
    (name) => {
      expect(createBackend(name, env).name).toBe(name);
    },
  );

  it("builds each provider's backend class", () => {
    expect(createBackend(BackendName.OpenAI, env)).toBeInstanceOf(OpenAiBackend);
    expect(createBackend(BackendName.Anthropic, env)).toBeInstanceOf(
      AnthropicBackend,
    );
    expect(createBackend(BackendName.Stub, env)).toBeInstanceOf(StubBackend);
  });

  it("surfaces the provider's own config errors", () => {
    expect(() => createBackend(BackendName.OpenAI, {})).toThrow(/AI_GATEWAY_API_KEY/);
    expect(() => createBackend(BackendName.Anthropic, {})).toThrow(
      /AI_GATEWAY_API_KEY/,
    );
  });
});

describe("BACKEND_NAMES", () => {
  it("lists every enum value", () => {
    expect(BACKEND_NAMES).toEqual(["openai", "anthropic", "stub"]);
  });
});

describe("isBackendName", () => {
  it("accepts registered names", () => {
    expect(isBackendName("openai")).toBe(true);
    expect(isBackendName("anthropic")).toBe(true);
    expect(isBackendName("aws-translate")).toBe(false);
  });

  it("rejects unknown names and enum member keys", () => {
    expect(isBackendName("deepl")).toBe(false);
    expect(isBackendName("grove")).toBe(false);
    expect(isBackendName("OpenAI")).toBe(false);
  });

  it("does not treat inherited object keys as backend names", () => {
    expect(isBackendName("__proto__")).toBe(false);
    expect(isBackendName("toString")).toBe(false);
  });
});
