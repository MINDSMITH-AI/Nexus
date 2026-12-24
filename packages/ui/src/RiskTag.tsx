export type RiskTier = "R1" | "R2" | "R3" | "R4";

const MEANING: Record<RiskTier, string> = {
  R1: "labels and layout",
  R2: "a small feature",
  R3: "data model or core logic",
  R4: "payments, security or migrations",
};

/** The square risk marker of the design. The tier is text, so it never relies on colour alone. */
export function RiskTag({ tier }: { tier: RiskTier }) {
  return (
    <span className={`nx-risk nx-risk-${tier.toLowerCase()}`} title={`Risk ${tier}: ${MEANING[tier]}`}>
      {tier}
    </span>
  );
}
