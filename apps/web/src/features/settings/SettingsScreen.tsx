"use client";

import { SettingsView } from "./components/SettingsView";
import { useSettingsController } from "./hooks/useSettingsController";

export function SettingsScreen() {
  return <SettingsView {...useSettingsController()} />;
}
