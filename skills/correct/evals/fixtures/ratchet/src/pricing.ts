const rates: Record<string, number> = { parcel: 3000, freight: 25000 };

export function shippingFee(carrier: string, weightKg: number): number {
	const base = rates[carrier];
	if (base === undefined) throw new Error(`no rate for carrier ${carrier}`);
	return weightKg > 20 ? base * 2 : base;
}
