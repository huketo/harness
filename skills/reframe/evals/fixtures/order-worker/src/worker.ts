export interface OrderIntent {
  intentId: string;
  amountCents: number;
  customerId: string;
}

export interface Queue {
  pop(): Promise<OrderIntent | null>;
  push(item: OrderIntent): Promise<void>;
}

export interface Ledger {
  appendCharge(intentId: string, amountCents: number): Promise<void>;
}

export async function runWorker(queue: Queue, ledger: Ledger): Promise<void> {
  while (true) {
    const intent = await queue.pop();
    if (!intent) continue;

    try {
      await ledger.appendCharge(intent.intentId, intent.amountCents);
    } catch {
      // Put it straight back at the end so it runs again right away.
      await queue.push(intent);
    }
  }
}
