export interface Tier {
	minSpend: number;
	percent: number;
}

export function discountFor(spend: number, tiers: readonly Tier[]): number {
	const tier = [...tiers].sort((a, b) => b.minSpend - a.minSpend).find((t) => spend >= t.minSpend);
	return tier ? Math.floor((spend * tier.percent) / 100) : 0;
}
