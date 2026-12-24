import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { toSignInView } from "../model/sign-in-view";
import { SignInCard } from "./SignInCard";

const base = {
  view: toSignInView("email", "", null),
  value: "",
  fieldError: null,
  isSubmitting: false,
  onChange: () => undefined,
  onSubmit: () => undefined,
  onBack: () => undefined,
};

describe("SignInCard", () => {
  it("submits the email step from the labelled field", async () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    render(<SignInCard {...base} onChange={onChange} onSubmit={onSubmit} />);
    expect(screen.getByRole("heading", { name: "Sign in to Nexus" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Work email"), "m{Enter}");
    expect(onChange).toHaveBeenCalledWith("m");
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("ties a wrong-password error to the field and offers another email", async () => {
    const onBack = vi.fn();
    render(
      <SignInCard
        {...base}
        view={toSignInView("password", "maria@acme.com", null)}
        fieldError="Wrong email or password"
        onBack={onBack}
      />,
    );
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Wrong email or password");
    expect(screen.getByRole("alert")).toHaveTextContent("Wrong email or password");
    await userEvent.click(screen.getByRole("button", { name: "Use another email" }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("disables the button while signing in", () => {
    render(<SignInCard {...base} view={toSignInView("password", "maria@acme.com", null)} isSubmitting />);
    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
  });

  it("shows no field or sign-in button when locked", () => {
    render(<SignInCard {...base} view={toSignInView("locked", "", "Try again later")} />);
    expect(screen.getByRole("heading", { name: "Account locked" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back to sign in" })).toBeInTheDocument();
  });

  it("offers to sign in again after the session ended", () => {
    render(<SignInCard {...base} view={toSignInView("ended", "", null)} />);
    expect(screen.getByRole("button", { name: "Sign in again" })).toBeInTheDocument();
  });
});
