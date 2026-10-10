class ApiResponse<T> {
    readonly success = true;
    readonly message: string;
    readonly data: T | null;

    constructor(message: string, data: T | null = null) {
        this.message = message;
        this.data = data;
    }
}

export default ApiResponse;
