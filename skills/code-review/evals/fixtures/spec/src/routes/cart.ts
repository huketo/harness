import { addToCart, type Cart, type Product } from "../cart.ts";

export function handleAdd(cart: Cart, product: Product, body: { quantity: number }): Cart {
	return addToCart(cart, product, body.quantity);
}
