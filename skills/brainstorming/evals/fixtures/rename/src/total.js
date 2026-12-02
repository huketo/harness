export function orderTotal(items, taxRate) {
  const tmp2 = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return tmp2 + tmp2 * taxRate;
}
