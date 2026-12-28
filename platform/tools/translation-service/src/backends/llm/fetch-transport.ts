/**
 * Default Transport backed by global fetch, with an AbortController
 * timeout. A request that fails in a way a later attempt can fix (network
 * error, HTTP 408, 429 or 5xx, timeout) is sent again after a growing delay,
 * up to MAX_ATTEMPTS in all. The first failure always gets a retry; later
 * ones do only while the failed attempts have used less than `timeoutMs`
 * between them. Slow failures (a timeout, a gateway 504) therefore get one
 * retry, and a call takes at most about twice `timeoutMs`. Provider-agnostic: the
 * caller supplies the provider label used on the BackendError it throws, so
 * failures are attributed to the backend that issued the request. fetchImpl
 * is injectable so tests never touch the network.
 */
import { BackendError } from "../errors.js";
import type {
  Transport,
  TransportRequest,
  TransportResponse,
} from "./transport.js";

export interface FetchTransportOptions {
  timeoutMs: number;
  provider: string;
  fetchImpl?: typeof fetch;
}

const MAX_ATTEMPTS = 4;
const BASE_RETRY_DELAY_MS = 2000;

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/** Doubles per failed attempt (2 s, 4 s, 8 s), randomised over its upper half. */
function retryDelayMs(failedAttempt: number): number {
  const ceiling = BASE_RETRY_DELAY_MS * 2 ** (failedAttempt - 1);
  return Math.floor(ceiling / 2 + (Math.random() * ceiling) / 2);
}

async function attemptOnce(
  request: TransportRequest,
  timeoutMs: number,
  provider: string,
  fetchImpl: typeof fetch,
): Promise<TransportResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(request.url, {
      method: "POST",
      headers: request.headers,
      body: request.body,
      signal: controller.signal,
    });
    // Read the body here, while the abort timer is still armed. A lazy
    // `() => response.text()` would run after the finally-block clears
    // the timer, so a provider that sends headers fast then stalls the
    // body would hang forever, unbounded by the timeout.
    const bodyText = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      text: () => Promise.resolve(bodyText),
    };
  } catch (cause) {
    if (controller.signal.aborted) {
      throw new BackendError({
        stage: "provider",
        provider,
        reason: "provider_timeout",
        message: `${provider} request timed out after ${timeoutMs}ms`,
        cause,
      });
    }
    throw new BackendError({
      stage: "provider",
      provider,
      reason: "provider_http_error",
      message: `${provider} request failed: ${
        cause instanceof Error ? cause.message : String(cause)
      }`,
      cause,
    });
  } finally {
    clearTimeout(timer);
  }
}

export function createFetchTransport(
  options: FetchTransportOptions,
): Transport {
  const { timeoutMs, provider } = options;
  const fetchImpl = options.fetchImpl ?? fetch;
  return async (request: TransportRequest): Promise<TransportResponse> => {
    let spentMs = 0;
    const canRetry = (attempt: number): boolean =>
      attempt < MAX_ATTEMPTS && (attempt === 1 || spentMs < timeoutMs);
    for (let attempt = 1; ; attempt++) {
      const startedAt = Date.now();
      let reason: string;
      try {
        const response = await attemptOnce(request, timeoutMs, provider, fetchImpl);
        spentMs += Date.now() - startedAt;
        if (response.ok || !isRetryableStatus(response.status) || !canRetry(attempt)) {
          return attempt === 1 ? response : { ...response, attempts: attempt };
        }
        reason = `http_${response.status}`;
      } catch (cause) {
        spentMs += Date.now() - startedAt;
        if (!(cause instanceof BackendError) || !canRetry(attempt)) throw cause;
        reason =
          cause.reason === "provider_timeout"
            ? `provider_timeout timeout_ms=${timeoutMs}`
            : "network_error";
      }
      const delayMs = retryDelayMs(attempt);
      console.warn(
        `translation provider retry: provider=${provider} failed_attempt=${attempt} next_attempt=${attempt + 1} reason=${reason} delay_ms=${delayMs}`,
      );
      await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
    }
  };
}
