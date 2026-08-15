import { describe, it, expect } from "vitest";

import { parseLinks, isValidUrl } from "./links";

describe("parseLinks", () => {
  it("returns an empty array for non-array input", () => {
    expect(parseLinks(null)).toEqual([]);
    expect(parseLinks(undefined)).toEqual([]);
    expect(parseLinks("not-an-array")).toEqual([]);
  });

  it("returns valid link items unchanged", () => {
    const input = [{ id: "1", url: "https://example.com", label: "HP" }];
    expect(parseLinks(input)).toEqual(input);
  });

  it("filters out malformed entries", () => {
    const input = [
      { id: "1", url: "https://example.com", label: "HP" },
      { id: "2", url: "https://example.com" }, // missing label
      { id: 3, url: "https://example.com", label: "HP" }, // id not a string
      null,
      "not-an-object",
    ];
    expect(parseLinks(input)).toEqual([{ id: "1", url: "https://example.com", label: "HP" }]);
  });
});

describe("isValidUrl", () => {
  it("accepts well-formed URLs", () => {
    expect(isValidUrl("https://example.com")).toBe(true);
    expect(isValidUrl("http://example.com/path?query=1")).toBe(true);
  });

  it("rejects malformed or empty strings", () => {
    expect(isValidUrl("")).toBe(false);
    expect(isValidUrl("not a url")).toBe(false);
  });
});
