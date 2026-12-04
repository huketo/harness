// Reference implementation and fast-path matcher for slash-delimited resource paths.
export function matchesRule(pattern, resource) {
	const pParts = pattern.split("/").filter(Boolean);
	const rParts = resource.split("/").filter(Boolean);
	if (pParts.length === 0) return rParts.length === 0;
	if (pParts[pParts.length - 1] === "*") {
		const prefix = pParts.slice(0, -1);
		if (rParts.length < prefix.length) return false;
		return prefix.every((seg, i) => seg === rParts[i]);
	}
	if (pParts.length !== rParts.length) return false;
	return pParts.every((seg, i) => seg === rParts[i]);
}

export function matchesRuleFast(pattern, resource) {
	const normP = pattern.replace(/^\/+|\/+$/g, "").replace(/\/+/g, "/");
	const normR = resource.replace(/^\/+|\/+$/g, "").replace(/\/+/g, "/");
	if (normP === "") return normR === "";
	if (normP.endsWith("/*")) {
		const prefix = normP.slice(0, -2);
		return normR === prefix || normR.startsWith(`${prefix}/`);
	}
	if (normP === "*") return true;
	return normP === normR;
}
