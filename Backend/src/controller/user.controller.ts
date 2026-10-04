import type { Request, Response } from 'express';
import apiError from '../utils/apiError.js';
import apiResponse from '../utils/apiResponse.js';
import { getUserById } from '../services/user.service.js';
import { userValidator } from '../validators/user.validator.js';

const getUsebyID = async (req: Request, res: Response) => {

    const userId = req.params.id;
    const validationResult = userValidator.safeParse({ id: userId });

    if (!validationResult.success) {
        throw new apiError(400, "Invalid user ID format");
    }

    const { id } = validationResult.data;
    const user = await getUserById(id);

    if (!user) {
        throw new apiError(404, 'User not found');
    }

    return new apiResponse(200, 'User retrieved successfully', user);
}

