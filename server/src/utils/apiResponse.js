/**
 * ApiResponse: every successful response has the same shape.
 *
 *   res.status(200).json(new ApiResponse(200, { user }, "Logged in"));
 */
class ApiResponse {
    constructor(statusCode, data, message = "Success") {
        this.statusCode = statusCode;
        this.success = true;
        this.message = message;
        this.data = data;
    }
}

export { ApiResponse };
