import { Badge, Button, Card } from "@nexus/ui";
import type { SettingsController } from "../hooks/useSettingsController";
import "./settings.css";

function StopPanel({
  view,
  stop,
}: {
  view: NonNullable<SettingsController["view"]>;
  stop: SettingsController["stop"];
}) {
  return (
    <Card role="region" aria-labelledby="set-stop">
      <div className="set-ph">
        <h2 id="set-stop">Emergency stop</h2>
        <Badge variant={view.stopped ? "bad" : "ok"}>{view.stopLabel}</Badge>
      </div>
      <div className="set-body">
        <p className="set-p">{view.stopDetail}</p>
        {stop.error && (
          <p className="nx-error" role="alert">
            {stop.error}
          </p>
        )}
        {view.stopped ? (
          <Button onClick={stop.release} disabled={stop.isPending}>
            {stop.isPending ? "Releasing…" : "Release emergency stop"}
          </Button>
        ) : stop.confirming ? (
          <div
            role="alertdialog"
            aria-labelledby="set-confirm-h"
            aria-describedby="set-confirm-p"
            className="set-confirm"
          >
            <h3 id="set-confirm-h">Stop the factory now?</h3>
            <p id="set-confirm-p" className="set-p">
              No new run starts and no approval executes until someone releases the stop. Work already running
              is not undone.
            </p>
            <div className="set-acts">
              <Button variant="danger" onClick={stop.engage} disabled={stop.isPending}>
                {stop.isPending ? "Stopping…" : "Engage emergency stop"}
              </Button>
              <Button onClick={stop.cancel} disabled={stop.isPending} autoFocus>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="danger" onClick={stop.ask}>
            Engage emergency stop…
          </Button>
        )}
      </div>
    </Card>
  );
}

function BudgetPanel({
  view,
  budget,
}: {
  view: NonNullable<SettingsController["view"]>;
  budget: SettingsController["budget"];
}) {
  return (
    <Card role="region" aria-labelledby="set-budget">
      <div className="set-ph">
        <h2 id="set-budget">Budget</h2>
        <span className="nx-muted set-num">{view.spent} used today</span>
      </div>
      <form
        className="set-body"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          budget.save();
        }}
      >
        {view.exhausted && (
          <p role="status" className="nx-error">
            Today&apos;s budget is used up. New runs wait until it resets or the cap is raised.
          </p>
        )}
        <div className="set-row">
          <div className="nx-field">
            <label htmlFor="set-cap">Daily cap, US dollars</label>
            <input
              id="set-cap"
              className="nx-input set-cap"
              inputMode="decimal"
              value={budget.value}
              aria-invalid={budget.fieldError !== null}
              aria-describedby={budget.fieldError ? "set-cap-err" : "set-cap-help"}
              onChange={(e) => {
                budget.change(e.target.value);
              }}
            />
          </div>
          <Button type="submit" variant="primary" disabled={!budget.dirty || budget.isPending}>
            {budget.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
        {budget.fieldError ? (
          <p id="set-cap-err" className="nx-error" role="alert">
            {budget.fieldError}
          </p>
        ) : (
          <p id="set-cap-help" className="nx-muted set-p">
            {view.remaining} left today. {view.resets}.
          </p>
        )}
        {budget.error && (
          <p className="nx-error" role="alert">
            {budget.error}
          </p>
        )}
      </form>
    </Card>
  );
}

export function SettingsView(c: SettingsController) {
  return (
    <section className="set-view" aria-labelledby="set-h">
      <h1 id="set-h">Settings</h1>
      {c.isLoading ? (
        <Card className="set-body" role="status">
          Loading settings…
        </Card>
      ) : !c.view ? (
        <Card className="set-body" role="alert">
          <p className="set-p">{c.error}</p>
          <Button onClick={c.retry}>Try again</Button>
        </Card>
      ) : (
        <>
          {c.isStale && (
            <p role="status" className="nx-muted">
              Showing the last settings we loaded. {c.error}
            </p>
          )}
          <div className="set-grid">
            <StopPanel view={c.view} stop={c.stop} />
            <BudgetPanel view={c.view} budget={c.budget} />
          </div>
        </>
      )}
    </section>
  );
}
