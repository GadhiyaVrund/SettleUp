class ApiResponse<T> {
    readonly success = true;
    readonly message: string;
    readonly data: T | null;
    readonly statusCode: number;

    constructor( statusCode: number, message: string, data: T | null = null) {
        this.message = message;
        this.data = data;
        this.statusCode = statusCode;
    }
}

export default ApiResponse;
