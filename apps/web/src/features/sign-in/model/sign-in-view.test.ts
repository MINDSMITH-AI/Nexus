import { describe, expect, it } from "vitest";
import { isWorkEmail, stepAfterFailure, toSignInView } from "./sign-in-view";

describe("sign-in view model", () => {
  it("accepts a plausible email and rejects the rest", () => {
    expect(isWorkEmail(" maria@acme.com ")).toBe(true);
    expect(isWorkEmail("maria@acme")).toBe(false);
    expect(isWorkEmail("maria acme.com")).toBe(false);
  });

  it("locks only when the API throttles; any other failure returns to the password", () => {
    expect(stepAfterFailure("RATE_LIMITED")).toBe("locked");
    expect(stepAfterFailure("INVALID_CREDENTIALS")).toBe("password");
    expect(stepAfterFailure("UNREACHABLE")).toBe("password");
  });

  it("shows the email under the password heading, and the API's reason when locked", () => {
    expect(toSignInView("password", " maria@acme.com ", null).sub).toBe("maria@acme.com");
    const locked = toSignInView("locked", "", "Too many failed sign-in attempts, try again later");
    expect(locked.sub).toContain("try again later");
    expect(locked.field).toBeNull();
    expect(locked.primaryLabel).toBe("");
  });
});
