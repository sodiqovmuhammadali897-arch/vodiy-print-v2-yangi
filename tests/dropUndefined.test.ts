import { describe, expect, it, vi } from "vitest";
vi.mock("../src/lib/firebase", () => ({ db: {} }));
import { dropUndefined } from "../src/lib/firestoreDb";

describe("dropUndefined", () => {
  it("leaves out undefined fields only", () => {
    expect(dropUndefined({ a: 1, b: undefined, c: null, d: "", e: 0 })).toEqual({ a: 1, c: null, d: "", e: 0 });
  });
});
