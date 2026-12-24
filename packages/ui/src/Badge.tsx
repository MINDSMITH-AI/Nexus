import type { HTMLAttributes } from "react";

export type BadgeVariant = "agent" | "human" | "ok" | "bad" | "idle" | "R3" | "R4";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant: BadgeVariant;
}

export function Badge({ variant, className, ...rest }: BadgeProps) {
  return (
    <span
      className={`nx-badge nx-badge-${variant.toLowerCase()}${className ? ` ${className}` : ""}`}
      {...rest}
    />
  );
}
