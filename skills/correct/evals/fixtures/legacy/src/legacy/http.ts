const TOKEN = process.env.API_TOKEN ?? "";

export async function get<T>(url: string): Promise<T> {
	const response = await fetch(url, { headers: { authorization: `Bearer ${TOKEN}` } });
	return (await response.json()) as T;
}

export async function post<T>(url: string, body: unknown): Promise<T> {
	const response = await fetch(url, {
		method: "POST",
		headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return (await response.json()) as T;
}
