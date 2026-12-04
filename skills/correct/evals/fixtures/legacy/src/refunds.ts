import { request } from "./api/client.ts";
import { log } from "./log.ts";

export async function refund(orderId: string, amount: number): Promise<void> {
	await request("POST", `${process.env.PAYMENTS_URL}/refunds`, { orderId, amount });
	log("refund.sent", { orderId, amount });
}
