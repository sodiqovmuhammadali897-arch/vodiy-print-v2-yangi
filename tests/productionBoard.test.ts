import { describe, expect, it } from "vitest";
import { NO_PRINTER, byColor, dueText, prodCounts, prodVisible, tabCounts, type ProdFilters, type ProdRow } from "../src/lib/productionBoard";

const row = (id: string, o: Partial<ProdRow> = {}): ProdRow => ({ id, status: "new", category: "Textil", company: "Vodiy Print", printer: "", overdue: false, daysLeft: 5, deadline: "2026-12-15", text: `VP-${id} Kepka`, ...o });
const F: ProdFilters = { tile: "all", tab: "all", category: "", company: "", printer: "", q: "" };
const rows = [
  row("1", { overdue: true, daysLeft: -35, deadline: "2026-10-29", printer: "d@x.uz" }),
  row("2", { overdue: true, daysLeft: -23, deadline: "2026-11-12" }),
  row("3", { category: "Tipografiya", company: "Kans Print", daysLeft: 1, deadline: "2026-12-10", status: "production" }),
  row("4", { status: "quality_control", printer: "d@x.uz", deadline: "2026-12-20" }),
  row("5", { status: "ready", deadline: "2026-12-01" }),
];

describe("productionBoard", () => {
  it("counts the tiles; ready lines count only as «Tayyor»", () => {
    expect(prodCounts(rows)).toEqual({ all: 4, late: 2, soon: 1, noprinter: 1, qc: 1, ready: 1 });
    expect(tabCounts(rows)).toMatchObject({ all: 4, new: 2, production: 1, quality_control: 1, ready: 1 });
  });
  it("sorts by deadline, most urgent first, and hides ready lines from «Hammasi»", () => {
    expect(prodVisible(rows, F).map((r) => r.id)).toEqual(["1", "2", "3", "4"]);
  });
  it("tiles, tabs and filters", () => {
    expect(prodVisible(rows, { ...F, tile: "late" }).map((r) => r.id)).toEqual(["1", "2"]);
    expect(prodVisible(rows, { ...F, tile: "ready" }).map((r) => r.id)).toEqual(["5"]);
    expect(prodVisible(rows, { ...F, tab: "ready", tile: "ready" }).map((r) => r.id)).toEqual(["5"]);
    expect(prodVisible(rows, { ...F, tab: "quality_control" }).map((r) => r.id)).toEqual(["4"]);
    expect(prodVisible(rows, { ...F, printer: NO_PRINTER }).map((r) => r.id)).toEqual(["2"]);
    expect(prodVisible(rows, { ...F, company: "Kans Print" }).map((r) => r.id)).toEqual(["3"]);
    expect(prodVisible(rows, { ...F, q: "vp-4" }).map((r) => r.id)).toEqual(["4"]);
  });
  it("deadline text", () => {
    expect(dueText({ overdue: true, daysLeft: -35 })).toEqual({ text: "35 kun kechikdi", tone: "rose" });
    expect(dueText({ overdue: false, daysLeft: 0 }).text).toBe("bugun");
    expect(dueText({ overdue: false, daysLeft: 1 }).text).toBe("ertaga");
    expect(dueText({ overdue: false, daysLeft: 4 })).toEqual({ text: "4 ish kuni", tone: "emerald" });
    expect(dueText({ overdue: false, daysLeft: null }).text).toBe("");
  });
  it("groups sizes by colour", () => {
    expect(byColor([{ color: "Oq", size: "M", qty: 10 }, { color: "Oq", size: "L", qty: 5 }, { color: "Qora", size: "M", qty: 3 }])).toEqual([
      { color: "Oq", total: 15, sizes: [{ size: "M", qty: 10 }, { size: "L", qty: 5 }] },
      { color: "Qora", total: 3, sizes: [{ size: "M", qty: 3 }] },
    ]);
  });
});
