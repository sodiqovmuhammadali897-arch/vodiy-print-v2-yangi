import { describe, expect, it } from "vitest";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { tasksOfClosedLeads } = require("../meta-webhook/erpTasks.js");

describe("open tasks of closed leads", () => {
  it("picks only open tasks whose lead is lost", () => {
    const leads = [{ id: "a", status: "lost" }, { id: "b", status: "accepted" }];
    const tasks = [
      { id: "1", lead_id: "a", status: "open" },
      { id: "2", lead_id: "a", status: "done" },
      { id: "3", lead_id: "b", status: "open" },
      { id: "4", lead_id: "x", status: "open" },
    ];
    expect(tasksOfClosedLeads(tasks, leads).map((t: { id: string }) => t.id)).toEqual(["1"]);
  });
});
