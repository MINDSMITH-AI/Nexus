import { Badge, Button, Card } from "@nexus/ui";
import type { AuditLogController } from "../hooks/useAuditLogController";
import "./audit-log.css";

const OUTCOME = {
  SUCCEEDED: ["ok", "Succeeded"],
  DENIED: ["human", "Denied"],
  FAILED: ["bad", "Failed"],
} as const;

function Filters({ filter, setFilter, apply }: Pick<AuditLogController, "filter" | "setFilter" | "apply">) {
  return (
    <form
      className="al-filters"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      <label>
        Actor
        <input
          value={filter.actor}
          maxLength={200}
          onChange={(e) => {
            setFilter("actor", e.target.value);
          }}
        />
      </label>
      <label>
        Outcome
        <select
          value={filter.outcome}
          onChange={(e) => {
            setFilter("outcome", e.target.value);
          }}
        >
          <option value="">Any</option>
          {Object.entries(OUTCOME).map(([value, [, label]]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Correlation id
        <input
          value={filter.correlationId}
          maxLength={200}
          onChange={(e) => {
            setFilter("correlationId", e.target.value);
          }}
        />
      </label>
      <Button type="submit">Filter</Button>
    </form>
  );
}

function Body(c: AuditLogController) {
  if (c.isLoading)
    return (
      <Card className="al-pad" role="status">
        Loading the audit log…
      </Card>
    );
  if (c.error && c.rows.length === 0)
    return (
      <Card className="al-pad" role="alert">
        <p>{c.error}</p>
        <Button onClick={c.retry}>Try again</Button>
      </Card>
    );
  if (c.rows.length === 0)
    return (
      <Card className="al-pad">
        <p>{c.isFiltered ? "No record matches these filters." : "Nothing has been recorded yet."}</p>
      </Card>
    );
  return (
    <>
      {c.isStale && (
        <p role="status" className="nx-muted">
          Showing the last records we loaded. {c.error}
        </p>
      )}
      <Card>
        <div className="nx-table-wrap">
          <table className="nx-table">
            <thead>
              <tr>
                {["When", "Actor", "Action", "Resource", "Outcome", "Correlation id"].map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {c.rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <time dateTime={r.occurredAt}>
                      {new Date(r.occurredAt).toLocaleString("en-GB", {
                        dateStyle: "medium",
                        timeStyle: "medium",
                      })}
                    </time>
                  </td>
                  <td className="al-mono">{r.actor}</td>
                  <td>{r.action}</td>
                  <td className="al-mono">
                    {r.resourceType} {r.resourceId}
                  </td>
                  <td>
                    <Badge variant={OUTCOME[r.outcome][0]}>{OUTCOME[r.outcome][1]}</Badge>
                  </td>
                  <td className="al-mono">{r.correlationId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

export function AuditLogView(c: AuditLogController) {
  return (
    <section className="al-view" aria-labelledby="al-h">
      <h1 id="al-h">Audit log</h1>
      <Filters filter={c.filter} setFilter={c.setFilter} apply={c.apply} />
      <Body {...c} />
    </section>
  );
}
