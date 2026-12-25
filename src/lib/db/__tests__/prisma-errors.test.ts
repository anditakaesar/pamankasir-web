import { Prisma } from "@prisma/client";
import { describe, expect, test } from "bun:test";
import { mapPrismaError } from "../prisma-errors";

function makeKnownError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("boom", {
    code,
    clientVersion: "6.19.3",
  });
}

describe("mapPrismaError", () => {
  test("maps P2025 to 404", async () => {
    const res = mapPrismaError(makeKnownError("P2025"), {
      notFound: "Item hilang.",
    });
    expect(res?.status).toBe(404);
    expect(await res?.json()).toEqual({ error: "Item hilang." });
  });

  test("maps P2002 and P2003 to 409", () => {
    expect(mapPrismaError(makeKnownError("P2002"))?.status).toBe(409);
    expect(mapPrismaError(makeKnownError("P2003"))?.status).toBe(409);
  });

  test("returns null for unrelated errors", () => {
    expect(mapPrismaError(makeKnownError("P2024"))).toBeNull();
    expect(mapPrismaError(new Error("generic"))).toBeNull();
  });
});
