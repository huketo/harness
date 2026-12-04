let token = "";

export async function currentToken(): Promise<string> {
	return token || refreshToken();
}

export async function refreshToken(): Promise<string> {
	const response = await fetch(process.env.AUTH_URL ?? "http://localhost:9000/token", { method: "POST" });
	token = ((await response.json()) as { token: string }).token;
	return token;
}
