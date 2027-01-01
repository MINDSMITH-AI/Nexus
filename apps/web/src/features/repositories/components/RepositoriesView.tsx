import { Button, Card } from "@nexus/ui";
import type { RepositoriesController } from "../hooks/useRepositoriesController";
import "./repositories.css";

function Body(c: RepositoriesController) {
  if (c.isLoading)
    return (
      <Card className="rp-pad" role="status">
        Loading repositories…
      </Card>
    );
  if (c.error && c.account === null)
    return (
      <Card className="rp-pad" role="alert">
        <p>{c.error}</p>
        <Button onClick={c.retry}>Try again</Button>
      </Card>
    );
  if (c.account === null)
    return (
      <Card className="rp-pad">
        <p>GitHub is not connected.</p>
        <p className="nx-muted">
          Your operator links the Nexus GitHub App installation to this organization.
        </p>
      </Card>
    );
  return (
    <>
      {c.isStale && (
        <p role="status" className="nx-muted">
          Showing the last list we loaded. {c.error}
        </p>
      )}
      {c.bindError && <p role="alert">{c.bindError}</p>}
      <p className="nx-muted">Connected to {c.account}.</p>
      <Card>
        <div className="nx-table-wrap">
          <table className="nx-table">
            <thead>
              <tr>
                {["Repository", "Default branch", "Visibility", "Project"].map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {c.rows.map((r) => (
                <tr key={r.id}>
                  <td className="rp-mono">{r.fullName}</td>
                  <td className="rp-mono">{r.defaultBranch}</td>
                  <td>{r.private ? "Private" : "Public"}</td>
                  <td>
                    <select
                      aria-label={`Project for ${r.fullName}`}
                      value={r.projectId ?? ""}
                      disabled={c.isBinding}
                      onChange={(e) => {
                        if (e.target.value) c.bind(r.id, e.target.value);
                      }}
                    >
                      <option value="" disabled>
                        Not bound
                      </option>
                      {c.projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {c.rows.length === 0 && <p className="rp-pad">The installation has no repositories.</p>}
      </Card>
    </>
  );
}

export function RepositoriesView(c: RepositoriesController) {
  return (
    <section className="rp-view" aria-labelledby="rp-h">
      <h1 id="rp-h">Repositories</h1>
      <Body {...c} />
    </section>
  );
}
