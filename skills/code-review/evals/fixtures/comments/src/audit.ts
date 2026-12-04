export interface AuditEntry {
	type: string;
	[key: string]: unknown;
}

export async function saveAudit(entry: AuditEntry): Promise<void> {
	const response = await fetch(`${process.env.AUDIT_URL}/entries`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ ...entry, at: new Date().toISOString() }),
	});
	if (!response.ok) throw new Error(`audit write failed with ${response.status}`);
}
