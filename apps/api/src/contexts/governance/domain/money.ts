/** Money is integer micro-dollars (1e-6 USD): no floating point ever decides a budget. */
export type Micros = number;

export const toMicros = (usd: number): Micros => Math.round(usd * 1e6);
export const toUsd = (micros: Micros): number => micros / 1e6;
export const formatUsd = (micros: Micros): string => `$${(micros / 1e6).toFixed(2)}`;
