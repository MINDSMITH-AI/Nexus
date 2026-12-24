import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RiskTag } from "./RiskTag";
import { Badge, type BadgeVariant, Button, Card, uiCss } from "./index";

describe("Button", () => {
  it("is a real button with an accessible name, type=button by default", () => {
    render(<Button>Approve</Button>);
    expect(screen.getByRole("button", { name: "Approve" })).toHaveAttribute("type", "button");
  });

  it("activates with Enter and Space", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<Button onClick={onClick}>Run</Button>);
    await user.tab();
    expect(screen.getByRole("button", { name: "Run" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("does not fire and is skipped by Tab when disabled", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <Button disabled onClick={onClick}>
        Run
      </Button>,
    );
    await user.tab();
    await user.click(screen.getByRole("button", { name: "Run" }));
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Run" })).not.toHaveFocus();
  });

  it("applies the variant class", () => {
    render(<Button variant="primary">Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveClass("nx-btn", "nx-btn-primary");
  });
});

describe("Badge", () => {
  it.each<BadgeVariant>(["agent", "human", "ok", "bad", "idle", "R3", "R4"])(
    "renders the %s variant with its text",
    (variant) => {
      render(<Badge variant={variant}>{variant} label</Badge>);
      expect(screen.getByText(`${variant} label`)).toHaveClass(`nx-badge-${variant.toLowerCase()}`);
    },
  );
});

describe("Card", () => {
  it("exposes a named region when asked", () => {
    render(
      <Card role="region" aria-label="Budget">
        content
      </Card>,
    );
    expect(screen.getByRole("region", { name: "Budget" })).toHaveTextContent("content");
  });
});

describe("uiCss", () => {
  it("only animates inside a no-preference reduced-motion query", () => {
    const outside = uiCss.replace(/@media \(prefers-reduced-motion:no-preference\)\{.*\}$/s, "");
    expect(uiCss).toContain("@media (prefers-reduced-motion:no-preference)");
    expect(outside).not.toMatch(/transition|animation|transform:translate/);
  });

  it("has a visible keyboard focus style and no raw hex colours", () => {
    expect(uiCss).toContain(".nx-btn:focus-visible");
    expect(uiCss).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("RiskTag", () => {
  it("shows the tier as text and explains it", () => {
    render(<RiskTag tier="R4" />);
    const tag = screen.getByText("R4");
    expect(tag).toHaveClass("nx-risk-r4");
    expect(tag).toHaveAttribute("title", "Risk R4: payments, security or migrations");
  });
});
