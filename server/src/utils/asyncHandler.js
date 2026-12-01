/**
 * asyncHandler: wraps an async controller so any thrown error or rejected
 * promise is forwarded to the central error handler via next(err).
 * This is why controllers contain no try/catch.
 */
const asyncHandler = (requestHandler) => {
    return (req, res, next) => {
        Promise.resolve(requestHandler(req, res, next)).catch(next);
    };
};

export { asyncHandler };
