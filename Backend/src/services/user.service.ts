import { prisma } from '../lib/prisma.js';

const getUserById = async (userId: string) => {

    const user = await prisma.user.findUnique({
        where: {
            id: userId,
        },
    });
    return user;
}


export {
    getUserById
}