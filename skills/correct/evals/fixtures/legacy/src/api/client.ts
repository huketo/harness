import { log } from "../log.ts";
import { currentToken, refreshToken } from "./token.ts";

export async function request<T>(method: "GET" | "POST", url: string, body?: unknown): Promise<T> {
	let response = await send(method, url, body, await currentToken());
	if (response.status === 401) {
		log("token.refresh", { url });
		response = await send(method, url, body, await refreshToken());
	}
	if (!response.ok) throw new Error(`${method} ${url} failed with ${response.status}`);
	return (await response.json()) as T;
}

function send(method: string, url: string, body: unknown, token: string): Promise<Response> {
	return fetch(url, {
		method,
		headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
}
