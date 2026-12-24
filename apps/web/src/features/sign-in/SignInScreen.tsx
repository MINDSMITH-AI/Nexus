"use client";

import { SignInCard } from "./components/SignInCard";
import { useSignInController } from "./hooks/useSignInController";

export function SignInScreen({ sessionEnded }: { sessionEnded: boolean }) {
  return <SignInCard {...useSignInController(sessionEnded)} />;
}
