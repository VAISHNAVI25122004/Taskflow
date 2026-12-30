const REQUEST_LIMIT = 10;
const WINDOW_MS = 60 * 60 * 1000;

export function createAiPlannerRateLimiter({ limit = REQUEST_LIMIT, windowMs = WINDOW_MS, now = Date.now } = {}) {
  // This in-memory limit is intentionally reset when the server restarts.
  const requestsByUser = new Map();

  return function aiPlannerRateLimiter(req, res, next) {
    const rawUserId = req.user?._id ?? req.user?.id;
    if (rawUserId === null || rawUserId === undefined) return next();

    const userId = rawUserId.toString();
    const currentTime = now();
    const recentRequests = (requestsByUser.get(userId) ?? [])
      .filter((timestamp) => currentTime - timestamp < windowMs);

    if (recentRequests.length >= limit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((recentRequests[0] + windowMs - currentTime) / 1000)
      );
      res.set('Access-Control-Expose-Headers', 'Retry-After');
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message: 'Too many AI planner requests. Try again later.',
      });
    }

    recentRequests.push(currentTime);
    requestsByUser.set(userId, recentRequests);
    return next();
  };
}

export const aiPlannerRateLimiter = createAiPlannerRateLimiter();