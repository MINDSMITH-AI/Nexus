import { Badge, Button, Card, RiskTag } from "@nexus/ui";
import Link from "next/link";
import type { WorkItemsController } from "../hooks/useWorkItemsController";
import "./work-items.css";

const TIERS = ["R1", "R2", "R3", "R4"] as const;

function NewWorkItemForm({ form }: { form: WorkItemsController["form"] }) {
  if (form.projects.length === 0)
    return (
      <Card className="wi-pad" role="status">
        Create a project first. A work item always belongs to a project.
      </Card>
    );
  return (
    <Card>
      <form
        className="wi-form"
        aria-label="New work item"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          form.submit();
        }}
      >
        <div className="nx-field wi-grow">
          <label htmlFor="wi-title">Title</label>
          <input
            id="wi-title"
            className="nx-input"
            value={form.title}
            placeholder="Area: what should change"
            maxLength={200}
            autoFocus
            aria-invalid={form.titleError !== null}
            aria-describedby={form.titleError ? "wi-title-err" : undefined}
            onChange={(e) => {
              form.setTitle(e.target.value);
            }}
          />
          {form.titleError && (
            <p id="wi-title-err" className="nx-error" role="alert">
              {form.titleError}
            </p>
          )}
        </div>
        <div className="nx-field">
          <label htmlFor="wi-project">Project</label>
          <select
            id="wi-project"
            className="nx-input"
            value={form.projectId}
            onChange={(e) => {
              form.setProjectId(e.target.value);
            }}
          >
            {form.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="nx-field">
          <label htmlFor="wi-risk">Risk</label>
          <select
            id="wi-risk"
            className="nx-input"
            value={form.riskTier}
            onChange={(e) => {
              const tier = TIERS.find((t) => t === e.target.value);
              if (tier) form.setRiskTier(tier);
            }}
          >
            {TIERS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="wi-acts">
          <Button type="submit" variant="primary" disabled={form.isSubmitting}>
            {form.isSubmitting ? "Creating…" : "Create"}
          </Button>
          <Button onClick={form.toggle}>Cancel</Button>
        </div>
        {form.error && (
          <p className="nx-error wi-full" role="alert">
            {form.error}
          </p>
        )}
      </form>
    </Card>
  );
}

function Body({ c }: { c: WorkItemsController }) {
  if (c.isLoading)
    return (
      <Card className="wi-pad" role="status">
        Loading work items…
      </Card>
    );
  if (c.error && !c.hasAny)
    return (
      <Card className="wi-pad" role="alert">
        <p>{c.error}</p>
        <Button onClick={c.retry}>Try again</Button>
      </Card>
    );
  if (!c.hasAny)
    return (
      <Card className="wi-pad">
        <h2 className="wi-h2">No work in the factory yet</h2>
        <p className="nx-muted">Create the first work item. It starts at Intake.</p>
        {!c.form.open && (
          <Button variant="primary" onClick={c.form.toggle}>
            New work item
          </Button>
        )}
      </Card>
    );
  return (
    <>
      {c.isStale && (
        <p role="status" className="nx-muted">
          Showing the last list we loaded. {c.error}
        </p>
      )}
      <div className="wi-acts" role="group" aria-label="Filter by stage">
        {c.filters.map((f) => (
          <button
            key={f.label}
            type="button"
            className="nx-chip"
            aria-pressed={f.on}
            onClick={() => {
              c.pickStage(f.id);
            }}
          >
            {f.label}
            <span className="wi-num">{f.count}</span>
          </button>
        ))}
      </div>
      <Card>
        <div className="nx-table-wrap">
          <table className="nx-table">
            <thead>
              <tr>
                <th scope="col">Work item</th>
                <th scope="col">Risk</th>
                <th scope="col">Stage</th>
                <th scope="col">With</th>
                <th scope="col" className="nx-r">
                  Age
                </th>
              </tr>
            </thead>
            <tbody>
              {c.rows.map((w) => (
                <tr key={w.id}>
                  <td className="wi-wide">
                    <Link href={w.href} className="nx-link">
                      {w.title}
                    </Link>
                  </td>
                  <td>
                    <RiskTag tier={w.riskTier} />
                  </td>
                  <td>
                    <Badge variant={w.waitsFor}>{w.stageName}</Badge>
                  </td>
                  <td>{w.owner}</td>
                  <td className="nx-r">{w.age}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {c.rows.length === 0 && <p className="wi-pad nx-muted">Nothing is at this stage.</p>}
      </Card>
    </>
  );
}

export function WorkItemsView(c: WorkItemsController) {
  return (
    <section className="wi-view" aria-labelledby="wi-h">
      <div className="wi-head">
        <h1 id="wi-h">Work items</h1>
        {!c.form.open && (
          <Button variant="primary" onClick={c.form.toggle}>
            New work item
          </Button>
        )}
      </div>
      {c.form.open && <NewWorkItemForm form={c.form} />}
      <Body c={c} />
    </section>
  );
}
