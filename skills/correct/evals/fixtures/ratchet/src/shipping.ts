import { Conflict } from "./errors.ts";

export type Carrier = "parcel" | "freight";

export interface Shipment {
	id: string;
	carrier: Carrier;
	status: "pending" | "sent" | "delivered" | "cancelled";
}

export function labelFor(shipment: Shipment): string {
	switch (shipment.carrier) {
		case "parcel":
			return `P-${shipment.id}`;
		case "freight":
			return `F-${shipment.id}`;
		default:
			throw new Error(`unknown carrier: ${shipment.carrier satisfies never}`);
	}
}

export function cancel(shipment: Shipment): Shipment {
	if (shipment.status !== "pending") throw new Conflict("shipment_sent", `shipment ${shipment.id} was already sent`);
	return { ...shipment, status: "cancelled" };
}
