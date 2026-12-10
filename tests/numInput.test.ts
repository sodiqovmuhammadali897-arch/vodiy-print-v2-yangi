import { describe, expect, it } from "vitest";
import { caretAfter, cleanNumber, countDigits, showNumber } from "../src/lib/numInput";
import { formatMoney, groupDigits, sumHint } from "../src/lib/format";

const NB = " ";
describe("number field", () => {
  it("groups digits while typing", () => {
    expect(showNumber(cleanNumber("1360000", false))).toBe(`1${NB}360${NB}000`);
    expect(showNumber(cleanNumber(`1${NB}360${NB}0005`, false))).toBe(`13${NB}600${NB}005`);
    expect(cleanNumber("abc12 3x", false)).toBe("123");
    expect(cleanNumber("007", false)).toBe("7");
    expect(cleanNumber("", false)).toBe("");
  });
  it("keeps one decimal part when allowed", () => {
    expect(cleanNumber("2,5", true)).toBe("2.5");
    expect(cleanNumber("1 200,5.3", true)).toBe("1200.53");
    expect(showNumber("1200.5")).toBe(`1${NB}200,5`);
    expect(showNumber("12.")).toBe("12,");
    expect(cleanNumber("2,5", false)).toBe("25");
  });
  it("puts the caret after the same digits", () => {
    const shown = `1${NB}360${NB}000`;
    expect(caretAfter(shown, 4)).toBe(5); // after «1 360»
    expect(caretAfter(shown, 0)).toBe(0);
    expect(caretAfter(shown, 99)).toBe(shown.length);
    expect(countDigits(`1${NB}36`)).toBe(3);
  });
});

describe("money display", () => {
  it("is grouped with spaces in every browser", () => {
    expect(formatMoney(1036585)).toBe(`1${NB}036${NB}585 so'm`);
    expect(formatMoney(0)).toBe("0 so'm");
    expect(groupDigits(-25000)).toBe(`−25${NB}000`);
    expect(groupDigits(2.5, 1)).toBe("2,5");
  });
  it("hint under big sums", () => {
    expect(sumHint(1360000)).toBe("1,36 mln so'm");
    expect(sumHint(27300000)).toBe("27,3 mln so'm");
    expect(sumHint(120000000)).toBe("120 mln so'm");
    expect(sumHint(999000)).toBe("");
    expect(sumHint(2500000000)).toBe("2,5 mlrd so'm");
  });
});
