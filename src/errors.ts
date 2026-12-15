/**
 * Error raised when the AClimate API answers with an error status (4xx or 5xx).
 */
export class AClimateApiError extends Error {
  /** HTTP status code returned by the API. */
  readonly status: number;
  /** Error detail returned by the API (the `detail` field when available). */
  readonly detail: string;

  /**
   * @param status HTTP status code returned by the API.
   * @param detail Error detail returned by the API.
   */
  constructor(status: number, detail: string) {
    super(`API error ${status}: ${detail}`);
    this.name = "AClimateApiError";
    this.status = status;
    this.detail = detail;
    // Keep `instanceof` working when the code is compiled to ES5-style classes
    Object.setPrototypeOf(this, AClimateApiError.prototype);
  }
}

/**
 * Error raised when the client has no access token to authenticate a request.
 */
export class AClimateAuthError extends Error {
  /**
   * @param message Explanation of why the request could not be authenticated.
   */
  constructor(message: string) {
    super(message);
    this.name = "AClimateAuthError";
    // Keep `instanceof` working when the code is compiled to ES5-style classes
    Object.setPrototypeOf(this, AClimateAuthError.prototype);
  }
}
