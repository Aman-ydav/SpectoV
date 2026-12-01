/**
 * ApiError: throw this from anywhere (controllers, services, middleware).
 * The central error handler turns it into a JSON response, so controllers
 * never need their own try/catch.
 *
 *   throw new ApiError(404, "Payment not found");
 *   throw new ApiError(422, "Validation failed", [{ field: "email", message: "Invalid email" }]);
 */
class ApiError extends Error {
    constructor(statusCode, message = "Something went wrong", errors = [], stack = "") {
        super(message);
        this.statusCode = statusCode;
        this.message = message;
        this.errors = errors; // optional [{ field, message }]
        this.data = null;
        this.success = false;

        if (stack) {
            this.stack = stack;
        } else {
            Error.captureStackTrace(this, this.constructor);
        }
    }
}

export { ApiError };
