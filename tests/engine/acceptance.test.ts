import { describe, expect, it } from 'vitest';
import { LIMITS } from '../../src/config/limits';
import { calculate } from '../../src/engine/calculate';
import type { CalculatorInputs } from '../../src/engine/types';

const L = LIMITS[2027];

function inputs(overrides: Partial<CalculatorInputs>): CalculatorInputs {
  return {
    grossSalaryDollars: null,
    payFrequency: 'biweekly',
    hasExtraPaycheck: false,
    remainingPaychecks: 26,
    ageBand: 'under50',
    customTargetDollars: null,
    mode: 'maxout',
    contributionUnit: 'percent',
    contributionValue: null,
    rothPercent: 0,
    priorYearFicaOver155k: null,
    ytdCurrentEmployerDollars: 0,
    priorEmployerDollars: 0,
    employerMatchRatePercent: null,
    employerMatchCapPercent: null,
    trueUp: 'unsure',
    federalMarginalRatePercent: null,
    stateMarginalRatePercent: null,
    ...overrides,
  };
}

const sum = (r: ReturnType<typeof calculate>) =>
  r.schedule.reduce((s, row) => s + row.employeeCents, 0);

describe('acceptance: required edge cases', () => {
  it('Under 50, biweekly 26: 25 × $980.76 + final $981.00 = $25,500.00', () => {
    const r = calculate(inputs({}), L);
    expect(r.regularPaycheckCents).toBe(98_076);
    expect(r.finalPaycheckCents).toBe(98_100);
    expect(sum(r)).toBe(2_550_000);
  });

  it('Under 50, biweekly 27: 26 × $944.44 + final $944.56 = $25,500.00', () => {
    const r = calculate(inputs({ hasExtraPaycheck: true, remainingPaychecks: 27 }), L);
    expect(r.totalPayPeriodsInYear).toBe(27);
    expect(r.regularPaycheckCents).toBe(94_444);
    expect(r.finalPaycheckCents).toBe(94_456);
    expect(sum(r)).toBe(2_550_000);
  });

  it('Ages 60–63, biweekly 26: 25 × $1,432.69 + final $1,432.75 = $37,250.00', () => {
    const r = calculate(inputs({ ageBand: '60to63' }), L);
    expect(r.regularPaycheckCents).toBe(143_269);
    expect(r.finalPaycheckCents).toBe(143_275);
    expect(sum(r)).toBe(3_725_000);
  });

  it('YTD $10,000 with 10 paychecks left: $15,500 room, 10 × $1,550.00', () => {
    const r = calculate(inputs({ ytdCurrentEmployerDollars: 10_000, remainingPaychecks: 10 }), L);
    expect(r.target!.remainingRoomCents).toBe(1_550_000);
    expect(r.regularPaycheckCents).toBe(155_000);
    expect(r.finalPaycheckCents).toBe(155_000);
    expect(sum(r)).toBe(1_550_000);
  });

  it('$150,000 salary, biweekly 26: 17% vs 18% whole-percent options and true-up warning', () => {
    const r = calculate(inputs({ grossSalaryDollars: 150_000 }), L);
    const wp = r.wholePercent!;
    // Gross per paycheck $5,769.23; exact ≈ 17.00% of each paycheck.
    expect(wp.exactPercent).toBeCloseTo(17.0, 2);
    expect(wp.roundedDown.percent).toBe(17);
    expect(wp.roundedUp.percent).toBe(18);

    // 17% of $5,769.23 = $980.77 → 26 × $980.77 = $25,500.02; payroll trims $0.02 on paycheck 26.
    expect(wp.roundedDown.perPaycheckCents).toBe(98_077);
    expect(wp.roundedDown.uncappedTotalCents).toBe(2_550_002);
    expect(wp.roundedDown.cappedTotalCents).toBe(2_550_000);
    expect(wp.roundedDown.trimmedCents).toBe(2);
    expect(wp.roundedDown.capOutPaycheckNumber).toBe(26);
    expect(wp.roundedDown.zeroPaychecksAfterCap).toBe(0);

    // 18% = $1,038.46 per paycheck → limit reached on paycheck 25, paycheck 26 gets $0.
    expect(wp.roundedUp.perPaycheckCents).toBe(103_846);
    expect(wp.roundedUp.capOutPaycheckNumber).toBe(25);
    expect(wp.roundedUp.zeroPaychecksAfterCap).toBe(1);
    expect(wp.roundedUp.trimmedCents).toBe(103_846 * 26 - 2_550_000);

    expect(r.earlyCapOut).toEqual({
      source: 'whole_percent_up',
      capOutPaycheckNumber: 25,
      zeroPaychecksAfterCap: 1,
    });
  });

  it('$90,000 salary, biweekly 26: rounding down falls short, rounding up caps out early', () => {
    const r = calculate(inputs({ grossSalaryDollars: 90_000 }), L);
    const wp = r.wholePercent!;
    expect(wp.exactPercent).toBeCloseTo(28.33, 2);
    expect(wp.roundedDown.percent).toBe(28);
    expect(wp.roundedDown.capOutPaycheckNumber).toBeNull();
    expect(wp.roundedDown.differenceVsGoalCents).toBeLessThan(0);
    expect(wp.roundedUp.percent).toBe(29);
    expect(wp.roundedUp.capOutPaycheckNumber).toBe(26);
    expect(r.earlyCapOut).toBeNull(); // limit reached on the final paycheck only
  });

  it('current contribution that front-loads flags early cap-out', () => {
    const r = calculate(
      inputs({ mode: 'check', contributionUnit: 'dollars', contributionValue: 2_000 }),
      L,
    );
    // $2,000 × 12 = $24,000; paycheck 13 reaches $25,500; paychecks 14–26 at $0.
    expect(r.earlyCapOut).toEqual({
      source: 'current_contribution',
      capOutPaycheckNumber: 13,
      zeroPaychecksAfterCap: 13,
    });
  });

  it('custom target $20,000 is split exactly and capped at the IRS limit when higher', () => {
    const r = calculate(inputs({ customTargetDollars: 20_000 }), L);
    expect(r.target!.goalCents).toBe(2_000_000);
    expect(sum(r)).toBe(2_000_000);
    expect(r.regularPaycheckCents).toBe(76_923);
    expect(r.finalPaycheckCents).toBe(76_925);

    const capped = calculate(inputs({ customTargetDollars: 40_000 }), L);
    expect(capped.target!.goalCents).toBe(2_550_000);
    expect(capped.target!.customGoalCappedAtLimit).toBe(true);
  });
});
