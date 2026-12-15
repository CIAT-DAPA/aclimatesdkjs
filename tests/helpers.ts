import { AClimateClient, type AClimateClientOptions } from "../src";

/** Request captured by the fake fetch. */
export interface RecordedCall {
  url: URL;
  method: string;
  headers: Record<string, string>;
  /** Parsed JSON body, or undefined when the request had no body. */
  body: unknown;
}

/** Item of the fake fetch queue: a response to return or an error to throw. */
export type QueuedResult = Response | Error;

/**
 * Build a JSON response like the ones returned by the API.
 *
 * @param data Value sent as the JSON body.
 * @param status HTTP status code. Defaults to 200.
 */
export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Create a fake fetch that records every call and returns the queued results in order.
 *
 * @param results Responses to return (or errors to throw), one per call.
 * @returns The fake fetch and the list of recorded calls.
 */
export function createFakeFetch(results: QueuedResult[]): { fetch: typeof fetch; calls: RecordedCall[] } {
  const queue = [...results];
  const calls: RecordedCall[] = [];

  const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: new URL(String(input)),
      method: init?.method ?? "GET",
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    const result = queue.shift();
    // A test that makes more calls than expected fails with a clear message
    if (result === undefined) {
      throw new Error("Fake fetch has no more queued results");
    }
    // Queued errors simulate network failures
    if (result instanceof Error) {
      throw result;
    }
    return result;
  };

  return { fetch: fakeFetch as typeof fetch, calls };
}

/**
 * Create a client connected to a fake fetch, with a fixed token and no retry delay.
 *
 * @param results Responses to return (or errors to throw), one per call.
 * @param options Client options that override the defaults of the tests.
 */
export function createClient(
  results: QueuedResult[],
  options: AClimateClientOptions = {},
): { client: AClimateClient; calls: RecordedCall[] } {
  const { fetch: fakeFetch, calls } = createFakeFetch(results);
  const client = new AClimateClient({
    baseUrl: "https://example.test",
    token: "test-token",
    retryDelayMs: 0,
    fetch: fakeFetch,
    ...options,
  });
  return { client, calls };
}

/**
 * Convert the query string of a recorded call into a plain object.
 *
 * @param call Recorded call.
 */
export function queryOf(call: RecordedCall): Record<string, string> {
  return Object.fromEntries(call.url.searchParams.entries());
}
