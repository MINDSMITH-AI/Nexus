import { Badge, Button, Card, RiskTag } from "@nexus/ui";
import type { InboxController } from "../hooks/useInboxController";
import "./inbox.css";

function Detail({
  selected,
  decide,
  isDeciding,
  decisionError,
}: Pick<InboxController, "decide" | "isDeciding" | "decisionError"> & {
  selected: NonNullable<InboxController["selected"]>;
}) {
  const blocked = isDeciding || selected.expired;
  return (
    <Card role="region" aria-labelledby="ib-detail-h">
      <div className="ib-pad ib-head">
        <h2 id="ib-detail-h">{selected.title}</h2>
        <p className="ib-meta">
          <Badge variant="human">{selected.subject}</Badge>
          <RiskTag tier={selected.riskTier} />
          <span>{selected.age}</span>
          <span>{selected.expired ? "Expired" : `Expires ${selected.expires}`}</span>
        </p>
      </div>
      <dl className="ib-pad ib-fields">
        {selected.fields.map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        <div>
          <dt>Action hash</dt>
          <dd className="ib-hash">{selected.actionHash}</dd>
        </div>
      </dl>
      {decisionError && (
        <p role="alert" className="ib-pad ib-error">
          {decisionError}
        </p>
      )}
      <div className="ib-pad ib-foot">
        <Button
          variant="primary"
          disabled={blocked}
          onClick={() => {
            decide("approve");
          }}
        >
          Approve
        </Button>
        <Button
          disabled={blocked}
          onClick={() => {
            decide("deny");
          }}
        >
          Deny
        </Button>
      </div>
    </Card>
  );
}

function Body(c: InboxController) {
  if (c.isLoading)
    return (
      <Card className="ib-pad" role="status">
        Loading approvals…
      </Card>
    );
  if (c.error && !c.selected)
    return (
      <Card className="ib-pad" role="alert">
        <p>{c.error}</p>
        <Button onClick={c.retry}>Try again</Button>
      </Card>
    );
  if (!c.selected)
    return (
      <Card className="ib-pad">
        <p>Nothing is waiting for you.</p>
        {c.decisionError && <p role="alert">{c.decisionError}</p>}
      </Card>
    );
  return (
    <>
      {c.isStale && (
        <p role="status" className="nx-muted">
          Showing the last list we loaded. {c.error}
        </p>
      )}
      <div className="ib-cols">
        <Card>
          <ul className="ib-list">
            {c.items.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  aria-current={i.id === c.selected?.id}
                  onClick={() => {
                    c.select(i.id);
                  }}
                >
                  <span>{i.title}</span>
                  <span className="ib-meta">
                    <Badge variant="human">{i.subject}</Badge>
                    <RiskTag tier={i.riskTier} />
                    {i.age}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Detail
          selected={c.selected}
          decide={c.decide}
          isDeciding={c.isDeciding}
          decisionError={c.decisionError}
        />
      </div>
    </>
  );
}

export function InboxView(c: InboxController) {
  return (
    <section className="ib-view" aria-labelledby="ib-h">
      <h1 id="ib-h">Inbox</h1>
      <Body {...c} />
    </section>
  );
}
