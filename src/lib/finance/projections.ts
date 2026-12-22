import { formatMinorUnits } from "./money";

export type ForecastInputs = {
  currentBalancePaise: bigint;
  monthlyIncomePaise: bigint;
  monthlyObligationsPaise: bigint;
  monthlyVariableExpensesPaise: bigint;
  horizonDays?: number[];
};

export function calculateForecast({
  currentBalancePaise,
  monthlyIncomePaise,
  monthlyObligationsPaise,
  monthlyVariableExpensesPaise,
  horizonDays = [7, 30, 60, 90],
}: ForecastInputs) {
  const netMonthlyPaise = monthlyIncomePaise - monthlyObligationsPaise - monthlyVariableExpensesPaise;
  const dailyRemainder = netMonthlyPaise % 30n;
  const netDailyPaise = netMonthlyPaise / 30n - (netMonthlyPaise < 0n && dailyRemainder !== 0n ? 1n : 0n);
  let lowBalanceDay: number | null = null;
  const points = horizonDays.map((days) => {
    const balancePaise = currentBalancePaise + netDailyPaise * BigInt(days);
    if (lowBalanceDay === null && balancePaise < 0n) lowBalanceDay = days;
    return { days, balance: formatMinorUnits(balancePaise) };
  });

  return {
    points,
    netMonthly: formatMinorUnits(netMonthlyPaise),
    netDaily: formatMinorUnits(netDailyPaise),
    lowBalanceDay,
    confidence: "Illustrative estimate",
    assumptions: [
      "Monthly income, obligations, and recorded variable spending continue at the current average.",
      "Monthly cash flow is spread evenly over 30 days; timing changes can materially affect the balance.",
      "Unrecorded expenses, income changes, fees, and future one-off costs are excluded.",
    ],
  };
}

export function calculateGoalPlan(input: {
  targetPaise: bigint;
  savedPaise: bigint;
  monthlyContributionPaise: bigint;
  monthsRemaining: number | null;
}) {
  const remainingPaise = input.targetPaise > input.savedPaise
    ? input.targetPaise - input.savedPaise
    : 0n;
  const recommendedMonthlyPaise = input.monthsRemaining && input.monthsRemaining > 0
    ? (remainingPaise + BigInt(input.monthsRemaining) - 1n) / BigInt(input.monthsRemaining)
    : 0n;

  return {
    remaining: formatMinorUnits(remainingPaise),
    progressPercent: input.targetPaise > 0n
      ? Number((input.savedPaise * 10_000n) / input.targetPaise) / 100
      : 0,
    recommendedMonthly: formatMinorUnits(recommendedMonthlyPaise),
    achievable: input.monthsRemaining === null || recommendedMonthlyPaise <= input.monthlyContributionPaise,
  };
}

export function calculateDebtPayoff(input: {
  principalPaise: bigint;
  annualRateTenThousandths: bigint;
  monthlyPaymentPaise: bigint;
}) {
  let balance = input.principalPaise;
  let months = 0;
  let totalInterestPaise = 0n;

  if (balance <= 0n) return { months: 0, totalInterest: "0.00", impossible: false };
  if (input.monthlyPaymentPaise <= 0n) {
    return { months: null, totalInterest: null, impossible: true };
  }

  while (balance > 0n && months < 1200) {
    const interest = (balance * input.annualRateTenThousandths + 6_000_000n) / 12_000_000n;
    const principal = input.monthlyPaymentPaise - interest;
    if (principal <= 0n) return { months: null, totalInterest: null, impossible: true };
    totalInterestPaise += interest;
    balance = principal >= balance ? 0n : balance - principal;
    months += 1;
  }

  return {
    months: balance > 0n ? null : months,
    totalInterest: balance > 0n ? null : formatMinorUnits(totalInterestPaise),
    impossible: balance > 0n,
  };
}

export function calculateMonthlyPayment(input: {
  principalPaise: bigint;
  annualRateTenThousandths: bigint;
  termMonths: number;
}) {
  if (input.principalPaise <= 0n || input.termMonths < 1) return 0n;
  const isPaidWithinTerm = (payment: bigint) => {
    let balance = input.principalPaise;
    for (let month = 0; month < input.termMonths && balance > 0n; month += 1) {
      const interest = (balance * input.annualRateTenThousandths + 6_000_000n) / 12_000_000n;
      if (payment <= interest) return false;
      balance = payment >= balance + interest ? 0n : balance + interest - payment;
    }
    return balance === 0n;
  };

  let low = (input.principalPaise + BigInt(input.termMonths) - 1n) / BigInt(input.termMonths);
  let high = input.principalPaise;
  while (!isPaidWithinTerm(high)) high *= 2n;
  while (low < high) {
    const middle = (low + high) / 2n;
    if (isPaidWithinTerm(middle)) high = middle;
    else low = middle + 1n;
  }
  return low;
}
