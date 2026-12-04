/** An amount in won. Always a whole number. */
export type Money = number & { readonly __brand: "Money" };

export function won(value: number): Money {
	if (!Number.isInteger(value)) throw new RangeError(`not a whole number of won: ${value}`);
	return value as Money;
}
