VERDICT: CHANGES
S1 [should] src/discounts.ts:7 tiers.sort mutates the caller's array. Fix: sort a copy.
S2 [should] src/discounts.ts:8 the discount is rounded to the nearest won; the intent says to drop fractions. Fix: use Math.floor.
REVIEW_DONE
