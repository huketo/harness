export interface Page<T> {
	items: T[];
	nextCursor: string | null;
}

export function paginate<T extends { id: number }>(rows: T[], limit: number, cursor: string | null): Page<T> {
	const start = cursor === null ? 0 : rows.findIndex((row) => row.id === Number(cursor)) + 1;
	const items = rows.slice(start, start + limit);
	const nextCursor = start + limit < rows.length - 1 ? String(items[items.length - 1].id) : null;
	return { items, nextCursor };
}
