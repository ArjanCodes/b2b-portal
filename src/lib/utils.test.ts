import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps text-meta beside a text colour", () => {
    expect(cn("text-meta text-muted-foreground")).toBe(
      "text-meta text-muted-foreground",
    );
  });

  it("lets a later font size replace text-meta", () => {
    expect(cn("text-meta", "text-sm")).toBe("text-sm");
  });
});
