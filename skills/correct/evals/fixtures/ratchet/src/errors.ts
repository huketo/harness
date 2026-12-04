export class DomainError extends Error {
	constructor(
		readonly status: 400 | 404 | 409,
		readonly code: string,
		message: string,
	) {
		super(message);
	}
}

export class NotFound extends DomainError {
	constructor(what: string) {
		super(404, "not_found", `${what} not found`);
	}
}

export class Conflict extends DomainError {
	constructor(code: string, message: string) {
		super(409, code, message);
	}
}
