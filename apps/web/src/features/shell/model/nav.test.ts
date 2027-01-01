import { describe, expect, it } from "vitest";
import { initials, NAV_ITEMS, slugFor } from "./nav";

describe("nav", () => {
  it("groups destinations in the design's order", () => {
    expect(NAV_ITEMS.map((i) => `${i.group ?? ""}:${i.label}`)).toEqual([
      ":Inbox",
      ":Dashboard",
      "Define:Knowledge",
      "Deliver:Work items",
      "Deliver:Runs",
      "Deliver:Releases",
      "Factory:Gates",
      "Connect:Repositories",
      "Connect:Runners",
      "Admin:Audit log",
      "Admin:Settings",
    ]);
  });
});

describe("initials", () => {
  it.each([
    ["Alfred Paul", "AP"],
    ["Owner", "O"],
    ["  maria  de la  cruz ", "MC"],
    ["", "?"],
  ])("%j -> %s", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe("slugFor", () => {
  it.each([
    ["Commerce Platform", "commerce-platform"],
    ["  Café & Crème!  ", "cafe-creme"],
    ["日本", ""],
    [`${"a".repeat(62)} b`, "a".repeat(62)],
  ])("%j -> %j", (name, expected) => {
    expect(slugFor(name)).toBe(expected);
  });
});
