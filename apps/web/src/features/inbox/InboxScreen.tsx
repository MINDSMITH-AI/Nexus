"use client";

import { InboxView } from "./components/InboxView";
import { useInboxController } from "./hooks/useInboxController";

export function InboxScreen() {
  return <InboxView {...useInboxController()} />;
}
