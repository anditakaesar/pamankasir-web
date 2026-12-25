import { describe, expect, test } from "bun:test";
import { isSameOriginMutation } from "../csrf";

describe("isSameOriginMutation", () => {
  test("allows safe HTTP methods regardless of headers", () => {
    const req = new Request("https://pos.example.com/api/orders", {
      method: "GET",
      headers: {
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
      },
    });
    expect(isSameOriginMutation(req)).toBe(true);
  });

  test("rejects cross-site Sec-Fetch-Site mutations", () => {
    const req = new Request("https://pos.example.com/api/orders", {
      method: "POST",
      headers: {
        host: "pos.example.com",
        origin: "https://pos.example.com",
        "sec-fetch-site": "cross-site",
      },
    });
    expect(isSameOriginMutation(req)).toBe(false);
  });

  test("rejects mismatched Origin host or port and null origin", () => {
    const wrongHost = new Request("https://pos.example.com/api/orders", {
      method: "POST",
      headers: {
        host: "pos.example.com",
        origin: "https://evil.example.com",
      },
    });
    expect(isSameOriginMutation(wrongHost)).toBe(false);

    const wrongPort = new Request("http://192.168.1.10:3000/api/orders", {
      method: "PATCH",
      headers: {
        host: "192.168.1.10:3000",
        origin: "http://192.168.1.10:8080",
      },
    });
    expect(isSameOriginMutation(wrongPort)).toBe(false);

    const nullOrigin = new Request("https://pos.example.com/api/orders", {
      method: "DELETE",
      headers: {
        host: "pos.example.com",
        origin: "null",
      },
    });
    expect(isSameOriginMutation(nullOrigin)).toBe(false);
  });

  test("allows matching Origin (including x-forwarded-host behind proxy)", () => {
    const req = new Request("http://127.0.0.1:3000/api/orders", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        "x-forwarded-host": "pos.kopidanco.id",
        origin: "https://pos.kopidanco.id",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(isSameOriginMutation(req)).toBe(true);
  });

  test("allows non-browser requests without Origin or Sec-Fetch-* headers", () => {
    const req = new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: { host: "localhost:3000" },
    });
    expect(isSameOriginMutation(req)).toBe(true);
  });
});
