import { type Money, won } from "./money.ts";
import { chargeCard } from "./payments.ts";

export interface Order {
	id: string;
	subtotal: Money;
	shipping: Money;
}

export async function checkout(order: Order, cardToken: string): Promise<Money> {
	const total = won(order.subtotal + order.shipping);
	await chargeCard(cardToken, total);
	return total;
}
