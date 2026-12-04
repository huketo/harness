import { DomainError } from "./errors.ts";

export interface Product {
	sku: string;
	price: number;
	maxPerOrder?: number;
}

export interface CartLine {
	product: Product;
	quantity: number;
}

export interface Cart {
	lines: CartLine[];
}

export class InvalidQuantity extends DomainError {}

export function addToCart(cart: Cart, product: Product, quantity: number): Cart {
	if (!Number.isInteger(quantity) || quantity < 1) throw new InvalidQuantity(String(quantity));
	const existing = cart.lines.find((line) => line.product.sku === product.sku);
	const lines = cart.lines.filter((line) => line.product.sku !== product.sku);
	lines.push({ product, quantity: (existing?.quantity ?? 0) + quantity });
	return { lines };
}
