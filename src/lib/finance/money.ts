const MONEY_PATTERN = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/;

export function parseMoneyToMinorUnits(value: string) {
  if (!MONEY_PATTERN.test(value)) {
    throw new Error("Enter a non-negative amount with up to two decimal places.");
  }

  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

export function formatMinorUnits(value: bigint) {
  const sign = value < 0n ? "-" : "";
  const absolute = value < 0n ? -value : value;
  const whole = absolute / 100n;
  const fraction = String(absolute % 100n).padStart(2, "0");
  return `${sign}${whole}.${fraction}`;
}

export function parsePercentageToTenThousandths(value: string) {
  if (!/^(?:0|[1-9]\d{0,2})(?:\.\d{1,4})?$/.test(value)) {
    throw new Error("Enter a percentage with up to four decimal places.");
  }
  const [whole, fraction = ""] = value.split(".");
  const units = BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
  if (units > 1_000_000n) throw new Error("Percentage cannot exceed 100.");
  return units;
}
