import { type Page, paginate } from "./pager.ts";

export interface OrderRow {
	id: number;
	total: number;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export function parseLimit(raw: string | undefined): number {
	const value = Number(raw ?? DEFAULT_LIMIT);
	if (!Number.isInteger(value) || value < 1) return DEFAULT_LIMIT;
	return Math.min(value, MAX_LIMIT);
}

export function listOrders(rows: OrderRow[], query: { limit?: string; cursor?: string }): Page<OrderRow> {
	return paginate(rows, parseLimit(query.limit), query.cursor ?? null);
}
