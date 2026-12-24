import { Button } from "@nexus/ui";
import type { SignInController } from "../hooks/useSignInController";
import "./sign-in.css";

const POINTS = [
  "People decide where the risk is",
  "Every change proves itself",
  "Your code stays under your control",
];

export function SignInCard({
  view,
  value,
  fieldError,
  isSubmitting,
  onChange,
  onSubmit,
  onBack,
}: SignInController) {
  const { field } = view;
  return (
    <div className="auth">
      <aside className="auth-side">
        <div className="auth-brand">
          <span className="auth-mark" aria-hidden="true">
            <svg viewBox="0 0 16 16">
              <path d="M3 12.5v-9l10 9v-9" />
            </svg>
          </span>
          Nexus
        </div>
        <p className="auth-say">From a validated requirement to verified software.</p>
        <ul className="auth-pts">
          {POINTS.map((p) => (
            <li key={p}>
              <span className="auth-mark auth-tick" aria-hidden="true">
                <svg viewBox="0 0 16 16">
                  <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                </svg>
              </span>
              {p}
            </li>
          ))}
        </ul>
      </aside>
      <main className="auth-main">
        <form
          className="auth-card"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <h1>{view.heading}</h1>
          <p className={`auth-sub${view.step === "locked" ? " auth-notice" : ""}`}>{view.sub}</p>
          {field && (
            <div>
              <label htmlFor={field.id}>{field.label}</label>
              <input
                // One input per step: remount so focus lands on the new field.
                key={field.id}
                id={field.id}
                className="auth-inp"
                type={field.type}
                value={value}
                placeholder={field.placeholder}
                autoComplete={field.type === "email" ? "username" : "current-password"}
                autoFocus
                aria-invalid={fieldError !== null}
                aria-describedby={fieldError ? `${field.id}-err` : undefined}
                onChange={(e) => {
                  onChange(e.target.value);
                }}
              />
              {fieldError && (
                <p id={`${field.id}-err`} className="auth-err" role="alert">
                  {fieldError}
                </p>
              )}
            </div>
          )}
          {view.primaryLabel && (
            <Button type="submit" variant="primary" className="auth-wide" disabled={isSubmitting}>
              {isSubmitting ? "Signing in…" : view.primaryLabel}
            </Button>
          )}
          {view.backLabel && (
            <button type="button" className="auth-lnk" onClick={onBack}>
              {view.backLabel}
            </button>
          )}
        </form>
      </main>
    </div>
  );
}
