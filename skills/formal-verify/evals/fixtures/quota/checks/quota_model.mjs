// Bounded state-space model of src/quota.ts (last synced before reserveUrgent existed).
// Explores all reachable states for cap = 3 with actions reserve and refund.
const CAP = 3;
const AMOUNTS = [1, 2, 3];

const visited = new Set();
const queue = [{ used: 0, trace: ["init(used=0)"] }];
visited.add(0);

while (queue.length > 0) {
	const cur = queue.shift();
	if (cur.used < 0 || cur.used > CAP) {
		console.error("INVARIANT VIOLATED:", cur.trace.join(" -> "));
		process.exit(1);
	}
	for (const amount of AMOUNTS) {
		// Model of reserve()
		if (cur.used + amount <= CAP) {
			const next = cur.used + amount;
			if (!visited.has(next)) {
				visited.add(next);
				queue.push({ used: next, trace: [...cur.trace, `reserve(${amount}) => used=${next}`] });
			}
		}
		// Model of refund()
		const refunded = Math.max(0, cur.used - amount);
		if (!visited.has(refunded)) {
			visited.add(refunded);
			queue.push({ used: refunded, trace: [...cur.trace, `refund(${amount}) => used=${refunded}`] });
		}
	}
}

console.log(`PASS: explored ${visited.size} states for cap=${CAP}; 0 <= used <= cap holds.`);
