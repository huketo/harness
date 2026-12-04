import { log } from "./log.ts";

export function recordLogin(userId: string): void {
	log("login", { userId });
}
