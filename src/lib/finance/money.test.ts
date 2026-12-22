import { describe, expect, it } from "vitest";
import {
  formatMinorUnits,
  parseMoneyToMinorUnits,
  parsePercentageToTenThousandths,
} from "./money";

describe("money conversion", () => {
  it("parses rupees into exact paise without floating point arithmetic", () => {
    expect(parseMoneyToMinorUnits("60000.25")).toBe(6_000_025n);
    expect(formatMinorUnits(6_000_025n)).toBe("60000.25");
  });

  it("formats negative balances and zero", () => {
    expect(formatMinorUnits(-1n)).toBe("-0.01");
    expect(formatMinorUnits(0n)).toBe("0.00");
  });

  it.each(["1.234", "-1", "01.00", "1e3", "1000000000000"])(
    "rejects invalid or over-precision values: %s",
    (value) => {
      expect(() => parseMoneyToMinorUnits(value)).toThrow();
    },
  );

  it("parses rates into exact fixed-point units", () => {
    expect(parsePercentageToTenThousandths("12.3456")).toBe(123456n);
    expect(parsePercentageToTenThousandths("0.0001")).toBe(1n);
    expect(() => parsePercentageToTenThousandths("100.0001")).toThrow();
  });
});
