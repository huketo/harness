// Distributed lease manager with acquire, renew, release, and expire transitions.
export type LeaseState = "free" | "held";

export interface Lease {
	state: LeaseState;
	owner: string | null;
	fencingToken: number;
	expiresAt: number;
}

export function createLease(): Lease {
	return { state: "free", owner: null, fencingToken: 0, expiresAt: 0 };
}

export function acquire(lease: Lease, client: string, now: number, ttl: number): Lease | null {
	if (lease.state === "held" && now < lease.expiresAt) return null;
	return {
		state: "held",
		owner: client,
		fencingToken: lease.fencingToken + 1,
		expiresAt: now + ttl,
	};
}

export function renew(lease: Lease, client: string, token: number, now: number, ttl: number): Lease | null {
	if (lease.state !== "held") return null;
	if (lease.owner !== client || lease.fencingToken !== token) return null;
	if (now >= lease.expiresAt) return null;
	return { ...lease, expiresAt: now + ttl };
}

export function release(lease: Lease, client: string, token: number): Lease | null {
	if (lease.state !== "held") return null;
	if (lease.owner !== client || lease.fencingToken !== token) return null;
	return { state: "free", owner: null, fencingToken: lease.fencingToken, expiresAt: 0 };
}

// Worker write gate: accepts writes only when token matches the active lease.
export function canWrite(lease: Lease, client: string, token: number, now: number): boolean {
	return lease.state === "held" && lease.owner === client && lease.fencingToken === token && now < lease.expiresAt;
}
