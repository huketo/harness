export const limits = {
	windowSeconds: 60,
	maxRequests: Number(process.env.RATE_LIMIT_MAX ?? 60),
	burst: 10,
};
