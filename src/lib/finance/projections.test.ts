import { describe, expect, it } from "vitest";
import {
  calculateDebtPayoff,
  calculateForecast,
  calculateGoalPlan,
  calculateMonthlyPayment,
} from "./projections";

describe("financial projections", () => {
  it("projects cash flow deterministically and flags a negative balance", () => {
    const forecast = calculateForecast({
      currentBalancePaise: 10_000n,
      monthlyIncomePaise: 0n,
      monthlyObligationsPaise: 30_000n,
      monthlyVariableExpensesPaise: 0n,
    });
    expect(forecast.points[0]?.balance).toBe("30.00");
    expect(forecast.lowBalanceDay).toBe(30);
  });

  it("recommends the exact monthly contribution needed for a goal", () => {
    expect(calculateGoalPlan({
      targetPaise: 100_000n,
      savedPaise: 20_000n,
      monthlyContributionPaise: 25_000n,
      monthsRemaining: 4,
    })).toMatchObject({
      remaining: "800.00",
      recommendedMonthly: "200.00",
      progressPercent: 20,
      achievable: true,
    });
  });

  it("estimates loan duration and identifies payments that never reduce principal", () => {
    expect(calculateDebtPayoff({
      principalPaise: 100_000n,
      annualRateTenThousandths: 0n,
      monthlyPaymentPaise: 25_000n,
    })).toMatchObject({ months: 4, totalInterest: "0.00", impossible: false });
    expect(calculateDebtPayoff({
      principalPaise: 100_000n,
      annualRateTenThousandths: 12_000_000n,
      monthlyPaymentPaise: 500n,
    }).impossible).toBe(true);
  });

  it("calculates a fixed-term payment using integer money math", () => {
    expect(calculateMonthlyPayment({
      principalPaise: 120_000n,
      annualRateTenThousandths: 0n,
      termMonths: 12,
    })).toBe(10_000n);
  });
});
