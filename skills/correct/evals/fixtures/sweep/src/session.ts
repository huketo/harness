import type { Clock } from "./clock.ts";

const TTL_MS = 30 * 60 * 1000;

export interface Session {
	id: string;
	issuedAt: number;
}

export function isExpired(session: Session, clock: Clock): boolean {
	return clock.now() - session.issuedAt > TTL_MS;
}
