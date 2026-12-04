import type { Money } from "./money.ts";

export async function chargeCard(cardToken: string, total: Money): Promise<void> {
	const response = await fetch(`${process.env.PG_URL}/approvals`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ cardToken, amount: total }),
	});
	if (!response.ok) throw new Error(`card approval failed with ${response.status}`);
}
