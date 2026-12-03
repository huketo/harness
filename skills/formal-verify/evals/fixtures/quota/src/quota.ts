// Per-tenant daily quota ledger.
export interface Ledger {
	cap: number;
	used: number;
}

export function createLedger(cap: number): Ledger {
	return { cap, used: 0 };
}

export function reserve(ledger: Ledger, amount: number): Ledger | null {
	if (amount <= 0) return null;
	if (ledger.used + amount > ledger.cap) return null;
	return { ...ledger, used: ledger.used + amount };
}

export function refund(ledger: Ledger, amount: number): Ledger {
	if (amount <= 0) return ledger;
	return { ...ledger, used: Math.max(0, ledger.used - amount) };
}

// Added for urgent operator retries.
export function reserveUrgent(ledger: Ledger, amount: number): Ledger | null {
	if (amount <= 0) return null;
	return { ...ledger, used: ledger.used + amount };
}
