"use client";

import { RepositoriesView } from "./components/RepositoriesView";
import { useRepositoriesController } from "./hooks/useRepositoriesController";

export function RepositoriesScreen() {
  return <RepositoriesView {...useRepositoriesController()} />;
}
