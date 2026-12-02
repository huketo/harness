import { limits } from "../config/limits";

const hits = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(clientId: string, plan: string, now = Date.now()): boolean {
	const max = plan === "enterprise" ? enterpriseMax(clientId) : limits.maxRequests;
	const entry = hits.get(clientId);
	if (!entry || entry.resetAt <= now) {
		hits.set(clientId, { count: 1, resetAt: now + limits.windowSeconds * 1000 });
		return true;
	}
	entry.count += 1;
	return entry.count <= max;
}

declare function enterpriseMax(clientId: string): number;
