import { describe, it, expect } from "vitest";

import { cn } from "./utils";

describe("cn", () => {
  it("resolves conflicting Tailwind classes, last one wins", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });

  it("drops falsy values", () => {
    expect(cn("a", false && "b", undefined, "c")).toBe("a c");
  });
});
