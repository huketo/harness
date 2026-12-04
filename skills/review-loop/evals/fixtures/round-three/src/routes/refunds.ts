import { loadOrder } from "../orders.ts";
import { refundOrder } from "../refund.ts";

export function handleRefund(params: { id: string }, body: { amount: number }) {
	return refundOrder(loadOrder(params.id), body.amount);
}
