import { type Order, saveOrder } from "./orders.ts";

export class RefundTooLarge extends Error {}

export function refundOrder(order: Order, amount: number): Order {
	const refunded = order.refunded + amount;
	if (refunded > order.paid) throw new RefundTooLarge(`${order.id}: ${refunded} > ${order.paid}`);
	return saveOrder({ ...order, refunded });
}
