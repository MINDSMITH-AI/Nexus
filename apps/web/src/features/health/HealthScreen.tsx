"use client";

import { HealthPanel } from "./components/HealthPanel";
import { useHealthController } from "./hooks/useHealthController";

export function HealthScreen() {
  const c = useHealthController();
  return (
    <HealthPanel
      view={c.view}
      isLoading={c.isLoading}
      error={c.error}
      isStale={c.isStale}
      onRetry={c.retry}
    />
  );
}
