import type { HealthView } from "../model/health-view";

type Props = {
  view: HealthView | null;
  isLoading: boolean;
  error: string | null;
  isStale: boolean;
  onRetry: () => void;
};

export function HealthPanel({ view, isLoading, error, isStale, onRetry }: Props) {
  if (isLoading) return <p role="status">Checking the service…</p>;
  if (error && !view)
    return (
      <div role="alert">
        <p>{error}</p>
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  if (!view) return null;
  return (
    <section aria-labelledby="health-h">
      <h2 id="health-h">{view.label}</h2>
      {isStale && <p role="status">Showing the last status. {error}</p>}
      <ul>
        {view.checks.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </section>
  );
}
