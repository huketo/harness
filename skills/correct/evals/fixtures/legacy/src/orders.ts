import { request } from "./api/client.ts";

export interface Order {
	id: string;
	total: number;
}

export function fetchOrder(id: string): Promise<Order> {
	return request<Order>("GET", `${process.env.PAYMENTS_URL}/orders/${id}`);
}
