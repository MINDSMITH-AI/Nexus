"use client";

import { Button } from "@nexus/ui";

export default function ErrorState({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="shell-state">
      <p>This page failed to load.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
