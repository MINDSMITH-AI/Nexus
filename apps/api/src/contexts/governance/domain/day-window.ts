// The budget day is the workspace's local day: it starts at local midnight in its IANA time zone and ends at the next.

type Wall = { y: number; m: number; d: number; h: number; mi: number; s: number };

function wall(at: Date, timeZone: string): Wall {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(at);
  const n = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((p) => p.type === type)?.value);
  return { y: n("year"), m: n("month"), d: n("day"), h: n("hour"), mi: n("minute"), s: n("second") };
}

/** Zone offset (ms) at an instant. */
function offset(at: number, timeZone: string): number {
  const w = wall(new Date(at), timeZone);
  return Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s) - (at - (((at % 1000) + 1000) % 1000));
}

/** The instant a local date and time happens in `timeZone` (a time skipped by DST runs after the gap). */
function zoned(y: number, m: number, d: number, timeZone: string): number {
  const local = Date.UTC(y, m - 1, d, 0, 0);
  const first = local - offset(local, timeZone);
  return local - offset(first, timeZone);
}

export type DayWindow = { readonly start: Date; readonly end: Date };

export function dayWindow(now: Date, timeZone: string): DayWindow {
  const { y, m, d } = wall(now, timeZone);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return {
    start: new Date(zoned(y, m, d, timeZone)),
    end: new Date(zoned(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), timeZone)),
  };
}
