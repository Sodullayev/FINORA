import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("class composition", () => {
  it("resolves conflicting Tailwind classes", () => {
    expect(cn("px-2", false, "px-4")).toBe("px-4");
  });
});
