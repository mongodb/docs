import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BackendName } from '@mongodb-docs/translation-service';
import { resolveBackendName, resolveModel, selectBackend } from './backend.js';

// Both LLM factories require a gateway key; set one so the test does not
// depend on the developer's shell or a loaded .env.
const previousKey = process.env.AI_GATEWAY_API_KEY;
beforeEach(() => {
  process.env.AI_GATEWAY_API_KEY = 'test-key';
});
afterEach(() => {
  if (previousKey === undefined) delete process.env.AI_GATEWAY_API_KEY;
  else process.env.AI_GATEWAY_API_KEY = previousKey;
});

describe('resolveBackendName', () => {
  it('routes by model family when no backend is given', () => {
    expect(resolveBackendName('claude-sonnet-5-5')).toBe(BackendName.Anthropic);
    expect(resolveBackendName('gpt-5.5')).toBe(BackendName.OpenAI);
    expect(resolveBackendName(undefined)).toBe(BackendName.OpenAI);
  });

  it('lets an explicit backend override the model family', () => {
    expect(resolveBackendName('claude-sonnet-5-5', BackendName.OpenAI)).toBe(BackendName.OpenAI);
    expect(resolveBackendName('gpt-5.5', BackendName.Stub)).toBe(BackendName.Stub);
  });
});

describe('resolveModel', () => {
  it('keeps an explicit model for the LLM backends', () => {
    expect(resolveModel(BackendName.Anthropic, 'claude-opus-5-5', {})).toBe('claude-opus-5-5');
    expect(resolveModel(BackendName.OpenAI, 'gpt-6', {})).toBe('gpt-6');
  });

  it("falls back to the backend's env override, then its default", () => {
    expect(resolveModel(BackendName.Anthropic, undefined, { ANTHROPIC_MODEL: 'claude-x' })).toBe('claude-x');
    expect(resolveModel(BackendName.OpenAI, undefined, { OPENAI_MODEL: '' })).toBe('gpt-5.5');
    expect(resolveModel(BackendName.Anthropic, undefined, {})).toBe('claude-sonnet-5-5');
  });

  it('is null for backends that take no model', () => {
    expect(resolveModel(BackendName.Stub, 'gpt-5.5', {})).toBeNull();
    expect(resolveModel(BackendName.AwsTranslate, undefined, {})).toBeNull();
  });
});

describe('selectBackend', () => {
  it('builds the anthropic backend for a claude model', () => {
    expect(selectBackend('claude-sonnet-5-5').name).toBe('anthropic');
  });

  it('builds the openai backend for any other model', () => {
    expect(selectBackend('gpt-5.5').name).toBe('openai');
    expect(selectBackend(undefined).name).toBe('openai');
  });

  it('builds the explicitly chosen backend', () => {
    expect(selectBackend('claude-sonnet-5-5', BackendName.OpenAI).name).toBe('openai');
    expect(selectBackend(undefined, BackendName.Stub).name).toBe('stub');
  });
});
