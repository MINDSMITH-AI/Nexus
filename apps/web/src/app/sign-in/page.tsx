import type { Metadata } from "next";
import { SignInScreen } from "@/features/sign-in/SignInScreen";

export const metadata: Metadata = { title: "Sign in to Nexus" };

export default async function Page({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  return <SignInScreen sessionEnded={reason === "expired"} />;
}
