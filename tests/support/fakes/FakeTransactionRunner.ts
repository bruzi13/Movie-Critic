import type { TransactionRunner } from '../../../src/core/database/TransactionRunner';

export class FakeTransactionRunner implements TransactionRunner {
  runs = 0;

  run<T>(work: () => Promise<T>): Promise<T> {
    this.runs += 1;
    return work();
  }
}
