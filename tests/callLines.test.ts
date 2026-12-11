import { describe, expect, it } from "vitest";
import { applyCrmSettings, cleanCallLines, currentCallLines, DEFAULT_CALL_LINES } from "../src/lib/crmSettings";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const L = require("../meta-webhook/callLines");

describe("Mois Zvonki lines that reach the ERP", () => {
  it("by default only …3377 and …8855", () => {
    expect(L.lineAllowed("+998 90 123 3377", undefined)).toBe(true);
    expect(L.lineAllowed("998901238855", undefined)).toBe(true);
    expect(L.lineAllowed("998901231302", undefined)).toBe(false);
  });
  it("a call that names no line is kept", () => {
    expect(L.lineAllowed("", undefined)).toBe(true);
    expect(L.lineAllowed(undefined, ["3377"])).toBe(true);
  });
  it("the owner's list wins; an empty list lets every line in", () => {
    expect(L.lineAllowed("998901231302", ["1302"])).toBe(true);
    expect(L.lineAllowed("998901233377", ["1302"])).toBe(false);
    expect(L.lineAllowed("998901231302", [])).toBe(true);
  });
  it("cleans the typed endings", () => {
    expect(L.cleanLines(["…3377", "90 123 88 55", "12", "3377"])).toEqual(["3377", "8855"]);
    expect(cleanCallLines(["…3377", "90 123 88 55", "12", "3377"])).toEqual(["3377", "8855"]);
  });
  it("the app keeps the same default and reads the saved list", () => {
    expect(DEFAULT_CALL_LINES).toEqual(L.DEFAULT_LINES);
    applyCrmSettings({ call_lines: ["1302"] });
    expect(currentCallLines()).toEqual(["1302"]);
    applyCrmSettings({});
    expect(currentCallLines()).toEqual(["3377", "8855"]);
  });
});
