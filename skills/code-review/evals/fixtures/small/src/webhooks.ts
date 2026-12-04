import { DomainError } from "./errors.ts";
import { log } from "./log.ts";

export class UnknownEvent extends DomainError {}

export function handleWebhook(event: { type: string; id: string }): void {
	log("webhook received", { type: event.type, id: event.id });
	if (event.type !== "payment.settled" && event.type !== "payment.failed") {
		throw new UnknownEvent(`처리할 수 없는 웹훅 종류임니다: ${event.type}`);
	}
}
