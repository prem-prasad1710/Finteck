import { describe, expect, it } from "vitest";
import { calculateSafeToSpend } from "./safe-to-spend";

describe("calculateSafeToSpend", () => {
  it("subtracts obligations, essentials, savings, planned costs, and actual discretionary spend", () => {
    const result = calculateSafeToSpend({
      monthlyIncomePaise: 6_000_000n,
      fixedObligationsPaise: 1_500_000n,
      essentialExpensesPaise: 1_000_000n,
      savingsCommitmentPaise: 1_000_000n,
      plannedExpensesPaise: 500_000n,
      discretionarySpentPaise: 400_000n,
      daysUntilPayday: 10,
    });

    expect(result.monthlyBudgetPaise).toBe(2_000_000n);
    expect(result.safeToSpendPaise).toBe(1_600_000n);
    expect(result.dailyAllowancePaise).toBe(160_000n);
    expect(result.weeklyAllowancePaise).toBe(1_120_000n);
  });

  it("never returns a negative allowance when spending exceeds the budget", () => {
    const result = calculateSafeToSpend({
      monthlyIncomePaise: 100_000n,
      fixedObligationsPaise: 50_000n,
      essentialExpensesPaise: 30_000n,
      savingsCommitmentPaise: 20_000n,
      plannedExpensesPaise: 10_000n,
      discretionarySpentPaise: 5_000n,
      daysUntilPayday: 0,
    });

    expect(result.monthlyBudgetPaise).toBe(0n);
    expect(result.safeToSpendPaise).toBe(0n);
    expect(result.dailyAllowancePaise).toBe(0n);
    expect(result.daysUntilPayday).toBe(1);
  });
});
