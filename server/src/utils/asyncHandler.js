// Lets controllers be async without try/catch: rejected promises are forwarded to the error middleware.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
