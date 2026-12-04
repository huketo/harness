import { NotFound } from "./errors.ts";

const stock = new Map<string, number>();

export function reserve(sku: string, quantity: number): void {
	const onHand = stock.get(sku);
	if (onHand === undefined) throw new NotFound(`sku ${sku}`);
	if (quantity <= 0) throw new Error(`reserve called with quantity ${quantity}`);
	if (onHand < quantity) throw new Error(`not enough stock for ${sku}`);
	stock.set(sku, onHand - quantity);
}

export function restock(sku: string, quantity: number): void {
	if (!Number.isInteger(quantity)) throw new Error(`restock quantity must be a whole number: ${quantity}`);
	stock.set(sku, (stock.get(sku) ?? 0) + quantity);
}
