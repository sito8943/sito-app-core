/**
 * Error thrown for any failed HTTP request
 */
export class HttpError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Server correlation id (`X-Request-Id` response header), when present */
  readonly requestId?: string;

  /**
   * @param status - HTTP status code (0 when the request never reached the server)
   * @param message - readable message, usually taken from the response body
   * @param body - parsed response body, if any
   * @param requestId - `X-Request-Id` of the failed response, if any
   */
  constructor(status: number, message: string, body?: unknown, requestId?: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
    if (requestId) this.requestId = requestId;
  }
}
