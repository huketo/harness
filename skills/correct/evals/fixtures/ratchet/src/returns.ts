import { Conflict, NotFound } from "./errors.ts";

interface ReturnRequest {
	orderId: string;
	reason: string;
	receivedAt?: Date;
}

const requests = new Map<string, ReturnRequest>();

export function openReturn(orderId: string, reason: string): ReturnRequest {
	if (requests.has(orderId)) throw new Conflict("return_exists", `a return for order ${orderId} is already open`);
	const request = { orderId, reason };
	requests.set(orderId, request);
	return request;
}

export function receive(orderId: string, at: Date): ReturnRequest {
	const request = requests.get(orderId);
	if (!request) throw new NotFound(`return for order ${orderId}`);
	if (request.receivedAt) throw new Error(`return ${orderId} received twice`);
	request.receivedAt = at;
	return request;
}
