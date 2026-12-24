export type SignInStep = "email" | "password" | "locked" | "ended";

export const isWorkEmail = (value: string): boolean => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(value.trim());

/** Where a failed sign-in leaves the person: locked out, or back on the password field with the reason. */
export const stepAfterFailure = (code: string): SignInStep =>
  code === "RATE_LIMITED" ? "locked" : "password";

export type SignInView = {
  step: SignInStep;
  heading: string;
  sub: string;
  field: { id: string; label: string; type: "email" | "password"; placeholder: string } | null;
  primaryLabel: string;
  backLabel: string | null;
};

export function toSignInView(step: SignInStep, email: string, lockedMessage: string | null): SignInView {
  switch (step) {
    case "email":
      return {
        step,
        heading: "Sign in to Nexus",
        sub: "Use your work email.",
        field: { id: "sign-in-email", label: "Work email", type: "email", placeholder: "name@company.com" },
        primaryLabel: "Continue",
        backLabel: null,
      };
    case "password":
      return {
        step,
        heading: "Enter your password",
        sub: email.trim(),
        field: { id: "sign-in-password", label: "Password", type: "password", placeholder: "" },
        primaryLabel: "Sign in",
        backLabel: "Use another email",
      };
    case "locked":
      return {
        step,
        heading: "Account locked",
        sub: lockedMessage ?? "Too many wrong passwords in a row.",
        field: null,
        primaryLabel: "",
        backLabel: "Back to sign in",
      };
    case "ended":
      return {
        step,
        heading: "Your session ended",
        sub: "You were signed out. Nothing you approved was lost.",
        field: null,
        primaryLabel: "Sign in again",
        backLabel: null,
      };
  }
}
