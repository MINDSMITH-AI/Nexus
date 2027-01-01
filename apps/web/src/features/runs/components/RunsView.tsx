import { Badge, Button, Card } from "@nexus/ui";
import Link from "next/link";
import type { RunsController } from "../hooks/useRunsController";
import "./runs.css";

const STATE = {
  queued: ["idle", "Queued"],
  running: ["agent", "Running"],
  succeeded: ["ok", "Succeeded"],
  failed: ["bad", "Failed"],
  cancelled: ["idle", "Cancelled"],
} as const;

function Body(c: RunsController) {
  if (c.isLoading)
    return (
      <Card className="rn-pad" role="status">
        Loading runs…
      </Card>
    );
  if (c.error && c.rows.length === 0)
    return (
      <Card className="rn-pad" role="alert">
        <p>{c.error}</p>
        <Button onClick={c.retry}>Try again</Button>
      </Card>
    );
  if (c.rows.length === 0)
    return (
      <Card className="rn-pad">
        <p>No runs yet.</p>
        <p className="nx-muted">Start one from a work item in Triage, Build or Verify.</p>
      </Card>
    );
  return (
    <>
      {c.isStale && (
        <p role="status" className="nx-muted">
          Showing the last runs we loaded. {c.error}
        </p>
      )}
      {c.cancelError && <p role="alert">{c.cancelError}</p>}
      <Card>
        <div className="nx-table-wrap">
          <table className="nx-table">
            <thead>
              <tr>
                {["Work item", "Step", "State", "Queued", ""].map((h) => (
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
                    <Link href={r.href} className="nx-link">
                      {r.title}
                    </Link>
                    {r.error && <p className="rn-error">{r.error}</p>}
                  </td>
                  <td>{r.kind}</td>
                  <td>
                    <Badge variant={STATE[r.state][0]}>{STATE[r.state][1]}</Badge>
                  </td>
                  <td>
                    <time dateTime={r.createdAt}>
                      {new Date(r.createdAt).toLocaleString("en-GB", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </time>
                  </td>
                  <td className="nx-r">
                    {r.canCancel && (
                      <Button
                        disabled={c.isCancelling}
                        aria-label={`Cancel ${r.kind} of ${r.title}`}
                        onClick={() => {
                          c.cancel(r.id);
                        }}
                      >
                        Cancel
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

export function RunsView(c: RunsController) {
  return (
    <section className="rn-view" aria-labelledby="rn-h">
      <h1 id="rn-h">Runs</h1>
      <Body {...c} />
    </section>
  );
}
