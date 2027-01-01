import { Button, Card } from "@nexus/ui";
import Link from "next/link";
import type { DashboardController } from "../hooks/useDashboardController";
import "./dashboard.css";

function Numbers({ totals, spend }: Pick<DashboardController, "totals" | "spend">) {
  const stats = [
    ["Open work items", totals.open],
    ["Needs a person", totals.needsPerson],
    ["With agents", totals.withAgents],
  ] as const;
  return (
    <Card>
      <dl className="db-stats">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        <div>
          <dt>Spent today</dt>
          <dd>
            {spend ? (
              <>
                {spend.spent}
                <small>of {spend.cap}</small>
              </>
            ) : (
              <small>Not available</small>
            )}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

function Line({ line }: Pick<DashboardController, "line">) {
  return (
    <Card role="region" aria-labelledby="db-line-h">
      <div className="db-panel-head">
        <h2 id="db-line-h">Line</h2>
        <p className="db-legend">
          <span className="db-node db-agent" aria-hidden="true" /> Agent stage
          <span className="db-node db-human" aria-hidden="true" /> Needs a person
        </p>
      </div>
      <ol className="db-line">
        {line.map((s) => (
          <li key={s.id}>
            <span className="db-rail" aria-hidden="true">
              <span className={`db-node db-${s.waitsFor}`} />
            </span>
            <h3>
              {s.name} <span>{s.count}</span>
            </h3>
            <p className="db-owner">{s.owner}</p>
            <ul>
              {s.items.map((i) => (
                <li key={i.id}>
                  <Link href={i.href} className={`db-item db-item-${s.waitsFor}`} title={i.title}>
                    {i.title}
                  </Link>
                </li>
              ))}
            </ul>
            {s.more > 0 && <p className="db-owner">{s.more} more</p>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Body(c: DashboardController) {
  if (c.isLoading)
    return (
      <Card className="db-pad" role="status">
        Loading dashboard…
      </Card>
    );
  if (c.error && !c.hasAny)
    return (
      <Card className="db-pad" role="alert">
        <p>{c.error}</p>
        <Button onClick={c.retry}>Try again</Button>
      </Card>
    );
  return (
    <>
      {c.isStale && (
        <p role="status" className="nx-muted">
          Showing the last data we loaded. {c.error}
        </p>
      )}
      <Numbers totals={c.totals} spend={c.spend} />
      <Line line={c.line} />
      {!c.hasAny && (
        <p className="nx-muted">
          Nothing is on the line yet.{" "}
          <Link href="/work-items" className="nx-link">
            Create the first work item
          </Link>
        </p>
      )}
    </>
  );
}

export function DashboardView(c: DashboardController) {
  return (
    <section className="db-view" aria-labelledby="db-h">
      <h1 id="db-h">Dashboard</h1>
      <Body {...c} />
    </section>
  );
}
