import { DomainError } from "./errors.ts";
import { log } from "./log.ts";

export function toResponse(error: unknown): { status: number; body: { code: string; message: string } } {
	if (error instanceof DomainError) return { status: error.status, body: { code: error.code, message: error.message } };
	log("http.unhandled", { error: String(error) });
	return { status: 500, body: { code: "internal", message: "internal error" } };
}
