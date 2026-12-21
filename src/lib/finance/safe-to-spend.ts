export type SafeToSpendInputs = {
  monthlyIncomePaise: bigint;
  fixedObligationsPaise: bigint;
  essentialExpensesPaise: bigint;
  savingsCommitmentPaise: bigint;
  plannedExpensesPaise: bigint;
  discretionarySpentPaise: bigint;
  daysUntilPayday: number;
};

export function calculateSafeToSpend(input: SafeToSpendInputs) {
  const monthlyBudgetPaise =
    input.monthlyIncomePaise -
    input.fixedObligationsPaise -
    input.essentialExpensesPaise -
    input.savingsCommitmentPaise -
    input.plannedExpensesPaise;
  const remainingPaise = monthlyBudgetPaise - input.discretionarySpentPaise;
  const safeToSpendPaise = remainingPaise > 0n ? remainingPaise : 0n;
  const daysUntilPayday = Math.max(1, Math.min(31, Math.trunc(input.daysUntilPayday)));

  return {
    monthlyBudgetPaise: monthlyBudgetPaise > 0n ? monthlyBudgetPaise : 0n,
    safeToSpendPaise,
    dailyAllowancePaise: safeToSpendPaise / BigInt(daysUntilPayday),
    weeklyAllowancePaise: (safeToSpendPaise * 7n) / BigInt(daysUntilPayday),
    daysUntilPayday,
  };
}
