import { describe, expect, it } from "vitest";
import { initials, NAV_ITEMS } from "./nav";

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
