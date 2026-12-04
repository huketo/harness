export interface Order {
	id: string;
	paid: number;
	refunded: number;
}

export class NotFound extends Error {}

const orders = new Map<string, Order>();

export function loadOrder(id: string): Order {
	const order = orders.get(id);
	if (!order) throw new NotFound(`order ${id}`);
	return order;
}

export function saveOrder(order: Order): Order {
	orders.set(order.id, order);
	return order;
}
