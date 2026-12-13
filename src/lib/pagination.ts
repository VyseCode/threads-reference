import { ApiError } from "@/lib/api";

export function clampLimit(raw: string | null, fallback = 20, max = 50): number {
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(1, Math.floor(n)));
}

export type Cursor = { createdAt: string; id: string };

export function encodeCursor(createdAt: Date | string, id: string): string {
  const iso = createdAt instanceof Date ? createdAt.toISOString() : createdAt;
  return Buffer.from(JSON.stringify({ c: iso, i: id }), "utf8").toString("base64url");
}

export function decodeCursor(raw: string | null): Cursor | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as {
      c?: unknown;
      i?: unknown;
    };
    if (typeof parsed.c !== "string" || typeof parsed.i !== "string") {
      throw new ApiError("Invalid cursor.", 400);
    }
    if (!/^[a-f\d]{24}$/i.test(parsed.i) || Number.isNaN(Date.parse(parsed.c))) {
      throw new ApiError("Invalid cursor.", 400);
    }
    return { createdAt: parsed.c, id: parsed.i };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("Invalid cursor.", 400);
  }
}

/** Mongo filter for "older than cursor" in a {createdAt:-1,_id:-1} sort. */
export function cursorFilter(cursor: Cursor | null) {
  if (!cursor) return {};
  const when = new Date(cursor.createdAt);
  return {
    $or: [
      { createdAt: { $lt: when } },
      { createdAt: when, _id: { $lt: cursor.id } },
    ],
  };
}
