import type { WorkItem } from "@nexus/contracts";
import { STAGES } from "@/features/work-items/model/work-item-view";

const SHOWN_PER_STAGE = 5;

/** The summary numbers and the nine-stage line, from the work items alone. */
export function toDashboard(items: readonly WorkItem[]) {
  const line = STAGES.map((stage) => {
    const here = items.filter((i) => i.stage === stage.id);
    return {
      id: stage.id,
      name: stage.name,
      owner: stage.owner,
      /** A gate waits for a person; any other stage is the agents'. */
      waitsFor: stage.gate ? ("human" as const) : ("agent" as const),
      count: here.length,
      more: Math.max(0, here.length - SHOWN_PER_STAGE),
      items: here
        .slice(0, SHOWN_PER_STAGE)
        .map((i) => ({ id: i.id, title: i.title, href: `/work-items/${i.id}` })),
    };
  });
  const open = line.filter((s) => s.id !== "live");
  const sum = (stages: typeof line) => stages.reduce((n, s) => n + s.count, 0);
  return {
    line,
    totals: {
      open: sum(open),
      needsPerson: sum(open.filter((s) => s.waitsFor === "human")),
      withAgents: sum(open.filter((s) => s.waitsFor === "agent")),
    },
  };
}
