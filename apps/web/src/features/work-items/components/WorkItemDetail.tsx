import { Badge, Button, Card, RiskTag } from "@nexus/ui";
import Link from "next/link";
import type { WorkItemController } from "../hooks/useWorkItemController";
import "./work-items.css";

const STATE_LABEL = { done: "done", current: "current stage", ahead: "not reached" } as const;

export function WorkItemDetail(c: WorkItemController) {
  if (c.isLoading)
    return (
      <Card className="wi-pad" role="status">
        Loading the work item…
      </Card>
    );
  if (c.notFound)
    return (
      <Card className="wi-pad" role="alert">
        <h1 className="wi-h2">Work item not found</h1>
        <p className="nx-muted">It does not exist in this organization, or you cannot see it.</p>
        <Link href="/work-items" className="nx-link">
          Back to work items
        </Link>
      </Card>
    );
  if (!c.item)
    return (
      <Card className="wi-pad" role="alert">
        <p>{c.error}</p>
        <Button onClick={c.retry}>Try again</Button>
      </Card>
    );
  const { item } = c;
  return (
    <section className="wi-view" aria-labelledby="wi-d">
      <Link href="/work-items" className="nx-link">
        Back to work items
      </Link>
      <div className="wi-head">
        <h1 id="wi-d">{item.title}</h1>
        <div className="wi-acts">
          <RiskTag tier={item.riskTier} />
          <Badge variant={item.waitsFor}>{item.stageName}</Badge>
        </div>
      </div>
      {c.isStale && (
        <p role="status" className="nx-muted">
          Showing what we last loaded. {c.error}
        </p>
      )}
      {c.gate && (
        <Card className="wi-pad">
          {c.gate.error && <p role="alert">{c.gate.error}</p>}
          <div className="wi-acts">
            <Button
              variant="primary"
              disabled={c.gate.isDeciding}
              onClick={() => {
                c.gate?.decide("approve");
              }}
            >
              {c.gate.label}
            </Button>
            {c.gate.canReject && (
              <Button
                disabled={c.gate.isDeciding}
                onClick={() => {
                  c.gate?.decide("reject");
                }}
              >
                Send back to Build
              </Button>
            )}
          </div>
        </Card>
      )}
      {c.run && (
        <Card className="wi-pad">
          {c.run.error && <p role="alert">{c.run.error}</p>}
          <Button variant="primary" disabled={c.run.isStarting} onClick={c.run.start}>
            {c.run.label}
          </Button>
          {c.run.isQueued && (
            <p role="status" className="nx-muted">
              Run queued. <Link href="/runs">See runs</Link>
            </p>
          )}
        </Card>
      )}
      <Card>
        <h2 className="wi-pad wi-h2">Stages</h2>
        <ol className="wi-line">
          {c.line.map((s) => (
            <li
              key={s.id}
              className={`wi-stg wi-${s.state}`}
              aria-current={s.state === "current" ? "step" : undefined}
            >
              <span className="wi-node" aria-hidden="true" />
              <span className="wi-stg-name">
                {s.name}
                <span className="wi-sr"> ({STATE_LABEL[s.state]})</span>
              </span>
              <span className="nx-muted wi-own">{s.owner}</span>
            </li>
          ))}
        </ol>
      </Card>
      <dl className="wi-facts">
        <div>
          <dt>With</dt>
          <dd>{item.owner}</dd>
        </div>
        <div>
          <dt>Waits for</dt>
          <dd>{item.waitsFor === "human" ? "A person's decision" : "Agents"}</dd>
        </div>
        <div>
          <dt>Age</dt>
          <dd>{item.age}</dd>
        </div>
      </dl>
    </section>
  );
}
