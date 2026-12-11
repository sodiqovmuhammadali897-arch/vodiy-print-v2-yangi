import { describe, expect, it } from "vitest";
import { shownRows, teamRows } from "../src/lib/teamStats";

const m = (id: string, name: string, plan: number) => ({ id, name, monthly_plan: plan }) as never;
const managers = [m("a", "Muhammadali", 85e6), m("b", "Muhammadiyor", 120e6), m("c", "Nuriddin", 85e6), m("d", "Jamila", 0)];
const orders = [{ manager_name: "Muhammadali ", total_amount: 52.1e6 }, { manager_name: "muhammadiyor", total_amount: 34.2e6 }, { manager_name: "Nuriddin", total_amount: 19.3e6 }];

describe("team stats", () => {
  const rows = teamRows(managers, orders);
  it("sums by name, sorts by %, leaves out no-plan no-sales people", () => {
    expect(rows.map((r) => r.manager.name)).toEqual(["Muhammadali", "Muhammadiyor", "Nuriddin"]);
    expect(Math.round(rows[0].progress)).toBe(61);
  });
  it("the owner sees all; a seller sees all only when public", () => {
    expect(shownRows(rows, { owner: true, isPublic: false, myId: null })).toHaveLength(3);
    expect(shownRows(rows, { owner: false, isPublic: true, myId: "c" })).toHaveLength(3);
    expect(shownRows(rows, { owner: false, isPublic: false, myId: "c" }).map((r) => r.manager.name)).toEqual(["Nuriddin"]);
    expect(shownRows(rows, { owner: false, isPublic: false, myId: null })).toHaveLength(0);
  });
});
