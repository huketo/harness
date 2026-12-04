import { roundHalfEven } from "./internal/rounding.js";

// Integer cents only: binary floats drift (0.1 + 0.2 !== 0.3).
export function addCents(a, b) {
  if (!Number.isInteger(a) || !Number.isInteger(b)) throw new TypeError("addCents takes integer cents");
  // add a and b
  return a + b;
}

export function percentOf(cents, percent) {
  return roundHalfEven((cents * percent) / 100);
}

export function formatCents(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
