/** Runs `work` in one database transaction; repositories used inside it join the transaction automatically. */
export interface TransactionRunner {
  run<T>(work: () => Promise<T>): Promise<T>;
}

export const TRANSACTION_RUNNER = Symbol("TRANSACTION_RUNNER");
