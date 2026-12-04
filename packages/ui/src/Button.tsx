import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "default" | "primary" | "quiet" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({ variant = "default", type = "button", className, ...rest }: ButtonProps) {
  const variantClass = variant === "default" ? "" : ` nx-btn-${variant}`;
  return (
    <button type={type} className={`nx-btn${variantClass}${className ? ` ${className}` : ""}`} {...rest} />
  );
}
