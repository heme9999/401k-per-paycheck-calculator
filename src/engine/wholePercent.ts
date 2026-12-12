import { percentOfCents } from './money';
import type { WholePercentOption, WholePercentResult } from './types';

/**
 * Many payroll portals accept only a whole-number percentage. Given the room
 * left to the goal, compare rounding the exact percentage down vs. up:
 * how close each lands to the goal, and whether (and on which remaining
 * paycheck) payroll would hit the IRS limit and stop deferrals.
 */
export function computeWholePercentOptions(params: {
  readonly goalRemainingCents: number;
  readonly limitRoomCents: number;
  readonly alreadyContributedCents: number;
  readonly goalCents: number;
  readonly remainingPaychecks: number;
  readonly grossPaycheckCents: number;
}): WholePercentResult | null {
  const {
    goalRemainingCents,
    limitRoomCents,
    alreadyContributedCents,
    goalCents,
    grossPaycheckCents,
  } = params;
  const remaining = Math.max(0, Math.floor(params.remainingPaychecks));
  if (grossPaycheckCents <= 0 || remaining === 0 || goalRemainingCents <= 0) return null;

  const exactPercent = (goalRemainingCents / (grossPaycheckCents * remaining)) * 100;
  // Guard float noise (e.g. 17.000000000002) before choosing floor/ceil.
  const snapped = Math.round(exactPercent * 1e6) / 1e6;
  const down = Math.min(100, Math.max(0, Math.floor(snapped)));
  const up = Math.min(100, Math.ceil(snapped));

  const option = (percent: number): WholePercentOption => {
    const perPaycheckCents = percentOfCents(grossPaycheckCents, percent);
    const uncappedFutureCents = perPaycheckCents * remaining;
    const cappedFutureCents = Math.min(uncappedFutureCents, limitRoomCents);
    const capOutPaycheckNumber =
      perPaycheckCents > 0 && uncappedFutureCents >= limitRoomCents && limitRoomCents > 0
        ? Math.ceil(limitRoomCents / perPaycheckCents)
        : null;
    const cappedTotalCents = alreadyContributedCents + cappedFutureCents;
    return {
      percent,
      perPaycheckCents,
      uncappedTotalCents: alreadyContributedCents + uncappedFutureCents,
      cappedTotalCents,
      differenceVsGoalCents: cappedTotalCents - goalCents,
      trimmedCents: uncappedFutureCents - cappedFutureCents,
      capOutPaycheckNumber,
      zeroPaychecksAfterCap:
        capOutPaycheckNumber !== null ? Math.max(0, remaining - capOutPaycheckNumber) : 0,
    };
  };

  return {
    exactPercent,
    roundedDown: option(down),
    roundedUp: option(up),
    isWhole: down === up,
  };
}
