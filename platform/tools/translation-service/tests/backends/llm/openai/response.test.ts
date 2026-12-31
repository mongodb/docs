import { describe, expect, it, jest } from "@jest/globals";
import { parseOpenAiResponse } from "../../../../src/backends/llm/openai/response.js";
import { BackendError } from "../../../../src/backends/errors.js";

function envelope(innerJson: string): string {
  return JSON.stringify({
    output: [
      {
        type: "message",
        content: [{ type: "output_text", text: innerJson }],
      },
    ],
  });
}

describe("parseOpenAiResponse", () => {
  it("returns a key/value map from a valid envelope", () => {
    const raw = envelope('{"translations":[{"key":"docs_home","value":"Inicio"}]}');
    const map = parseOpenAiResponse(raw).translations;
    expect(map.get("docs_home")).toBe("Inicio");
    expect(map.size).toBe(1);
  });

  it("reads the usage block when the provider reports one", () => {
    const raw = JSON.stringify({
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: '{"translations":[{"key":"a","value":"b"}]}',
            },
          ],
        },
      ],
      usage: {
        input_tokens: 120,
        output_tokens: 45,
        input_tokens_details: { cached_tokens: 30 },
      },
    });
    expect(parseOpenAiResponse(raw).usage).toEqual({
      input: 90,
      output: 45,
      cache_read: 30,
    });
  });

  it("reports cache writes separately and excludes them from input", () => {
    const raw = JSON.stringify({
      output_text: '{"translations":[{"key":"a","value":"b"}]}',
      usage: {
        input_tokens: 120,
        output_tokens: 45,
        input_tokens_details: { cached_tokens: 30, cache_write_tokens: 20 },
      },
    });
    expect(parseOpenAiResponse(raw).usage).toEqual({
      input: 70,
      output: 45,
      cache_read: 30,
      cache_write: 20,
    });
  });

  it("accepts the legacy prompt_tokens/completion_tokens spelling", () => {
    const raw = JSON.stringify({
      output_text: '{"translations":[{"key":"a","value":"b"}]}',
      usage: { prompt_tokens: 10, completion_tokens: 4 },
    });
    expect(parseOpenAiResponse(raw).usage).toEqual({ input: 10, output: 4 });
  });

  it("reports no usage when the envelope has no recognizable usage block", () => {
    const raw = envelope('{"translations":[{"key":"a","value":"b"}]}');
    expect(parseOpenAiResponse(raw).usage).toBeUndefined();
  });

  it("reports no usage when the usage block has non-numeric tokens", () => {
    const raw = JSON.stringify({
      output_text: '{"translations":[{"key":"a","value":"b"}]}',
      usage: { input_tokens: "lots", output_tokens: 4 },
    });
    expect(parseOpenAiResponse(raw).usage).toBeUndefined();
  });

  it("also reads a top-level output_text envelope", () => {
    const raw = JSON.stringify({
      output_text: '{"translations":[{"key":"a","value":"b"}]}',
    });
    expect(parseOpenAiResponse(raw).translations.get("a")).toBe("b");
  });

  it("skips non-output_text content parts within a message", () => {
    const raw = JSON.stringify({
      output: [
        {
          type: "message",
          content: [
            { type: "reasoning_text", text: "ignore me" },
            {
              type: "output_text",
              text: '{"translations":[{"key":"a","value":"b"}]}',
            },
          ],
        },
      ],
    });
    expect(parseOpenAiResponse(raw).translations.get("a")).toBe("b");
  });

  it("skips non-message output items that carry an output_text part", () => {
    const raw = JSON.stringify({
      output: [
        {
          type: "reasoning",
          content: [{ type: "output_text", text: "not json - must be skipped" }],
        },
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: '{"translations":[{"key":"a","value":"b"}]}',
            },
          ],
        },
      ],
    });
    expect(parseOpenAiResponse(raw).translations.get("a")).toBe("b");
  });

  it("throws provider_unparseable when the body is not JSON", () => {
    try {
      parseOpenAiResponse("not json");
      throw new Error("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(BackendError);
      expect((err as BackendError).reason).toBe("provider_unparseable");
    }
  });

  it("throws provider_invalid_shape when translations is missing", () => {
    const raw = envelope('{"nope":true}');
    try {
      parseOpenAiResponse(raw);
      throw new Error("expected throw");
    } catch (err) {
      expect((err as BackendError).reason).toBe("provider_invalid_shape");
    }
  });

  it("throws provider_invalid_shape when an item value is not a string", () => {
    const raw = envelope('{"translations":[{"key":"a","value":5}]}');
    try {
      parseOpenAiResponse(raw);
      throw new Error("expected throw");
    } catch (err) {
      expect((err as BackendError).reason).toBe("provider_invalid_shape");
    }
  });

  it("falls through to output[] when top-level output_text is an empty string", () => {
    const raw = JSON.stringify({
      output_text: "",
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: '{"translations":[{"key":"a","value":"b"}]}',
            },
          ],
        },
      ],
    });
    expect(parseOpenAiResponse(raw).translations.get("a")).toBe("b");
  });

  it("leaves out a key the model returns twice instead of throwing", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const raw = envelope(
      '{"translations":[{"key":"a","value":"1"},{"key":"a","value":"2"},{"key":"b","value":"B"}]}',
    );
    expect([...parseOpenAiResponse(raw).translations]).toEqual([["b", "B"]]);
    warn.mockRestore();
  });
});
