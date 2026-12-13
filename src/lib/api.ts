import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function errorBody(code: string, message: string, details?: unknown) {
  return details === undefined ? { error: { code, message } } : { error: { code, message, details } };
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(message: string, status = 400, code?: string) {
  const resolved =
    code ??
    (status === 400
      ? "validation_error"
      : status === 401
        ? "unauthorized"
        : status === 403
          ? "forbidden"
          : status === 404
            ? "not_found"
            : status === 409
              ? "conflict"
              : status === 429
                ? "rate_limited"
                : status === 503
                  ? "unavailable"
                  : "error");
  return NextResponse.json(errorBody(resolved, message), { status });
}

export function handleError(error: unknown) {
  if (error instanceof ApiError) {
    return fail(error.message, error.status, error.code);
  }
  if (error instanceof ZodError) {
    const first = error.issues[0];
    const details = error.issues.map((i) => ({
      path: i.path.join("."),
      message: i.message,
    }));
    return NextResponse.json(
      errorBody("validation_error", first?.message ?? "Invalid input.", details),
      { status: 400 },
    );
  }
  if (error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === 11000) {
    return fail("That value is already in use.", 409, "conflict");
  }
  if (error && typeof error === "object" && "name" in error && (error as { name?: unknown }).name === "ValidationError") {
    return fail("The record did not pass validation.", 400, "validation_error");
  }
  if (
    error &&
    typeof error === "object" &&
    "name" in error &&
    ((error as { name?: unknown }).name === "MongoServerSelectionError" ||
      (error as { name?: unknown }).name === "MongoNetworkError")
  ) {
    return fail("Database is unavailable. Please try again shortly.", 503, "unavailable");
  }
  console.error("[api] unexpected error:", error);
  return fail("Something went wrong. Please try again.", 500, "internal_error");
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("Request body must be valid JSON.", 400);
  }
}
