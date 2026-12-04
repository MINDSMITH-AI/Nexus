import type { HTMLAttributes } from "react";

/** Plain surface container. Pass `role`/`aria-labelledby` when it needs to be a landmark. */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`nx-card${className ? ` ${className}` : ""}`} {...rest} />;
}
