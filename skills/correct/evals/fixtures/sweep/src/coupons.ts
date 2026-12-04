import type { Clock } from "./clock.ts";
import { log } from "./log.ts";

export interface Coupon {
	code: string;
	expiresAt: number;
	percent: number;
}

export function redeem(coupon: Coupon, subtotal: number, clock: Clock): number {
	if (clock.now() > coupon.expiresAt) {
		log("coupon.expired", { code: coupon.code });
		return subtotal;
	}
	const discount = Math.floor((subtotal * coupon.percent) / 100);
	return subtotal - discount;
}
