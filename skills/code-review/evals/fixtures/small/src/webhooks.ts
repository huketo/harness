import { DomainError } from "./errors.ts";
import { log } from "./log.ts";

export class UnknownEvent extends DomainError {}

export function handleWebhook(event: { type: string; id: string }): void {
	log("webhook recieved", { type: event.type, id: event.id });
	if (event.type !== "payment.settled" && event.type !== "payment.failed") throw new UnknownEvent(event.type);
}
