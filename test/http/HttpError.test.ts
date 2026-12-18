import { describe, expect, it } from "vitest";
import { HttpError, isHttpError } from "../../src/http";

describe("HttpError", () => {
  it("carries status, message and body", () => {
    const error = new HttpError(404, "Not found", { code: "x" });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("HttpError");
    expect(error.status).toBe(404);
    expect(error.body).toEqual({ code: "x" });
  });

  it("carries an optional requestId", () => {
    expect(new HttpError(500, "x", undefined, "req-1").requestId).toBe("req-1");
    expect(new HttpError(500, "x").requestId).toBeUndefined();
  });

  it("isHttpError matches any status, or only the listed ones", () => {
    const error = new HttpError(401, "no");
    expect(isHttpError(error)).toBe(true);
    expect(isHttpError(error, 401, 403)).toBe(true);
    expect(isHttpError(error, 500)).toBe(false);
    expect(isHttpError(new Error("x"))).toBe(false);
    expect(isHttpError(null, 401)).toBe(false);
  });
});
