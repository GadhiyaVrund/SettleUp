import type { ErrorRequestHandler } from 'express';
import ApiError from '../utils/apiError.js';

const errorMiddleware: ErrorRequestHandler = (err, req, res, next) => {

    let statusCode = 500;
    let message = 'Internal Server Error';

    if (err instanceof ApiError) {
        statusCode = err.statusCode;
        message = err.message;
    }


    return res.status(statusCode).json({
        success: false,
        message: message,
        data: null
    });
};

export default errorMiddleware;