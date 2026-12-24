import { expect, test } from "@playwright/test";
import { OWNER } from "./playwright.config.js";

test("sign in, see the shell, sign out", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/); // no session: the shell sends the browser here

  await page.getByLabel("Work email").fill(OWNER.email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "All systems working" })).toBeVisible();
  await expect(page.getByText("No projects yet.")).toBeVisible(); // an authenticated, tenant-scoped call succeeded

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/); // the session is gone, not just the page
});

test("a wrong password is refused with a reason", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Work email").fill(OWNER.email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByLabel("Password")).toHaveAccessibleDescription("Wrong email or password");
});
