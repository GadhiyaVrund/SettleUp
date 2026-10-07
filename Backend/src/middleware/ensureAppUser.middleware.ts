import type { Request, Response, NextFunction } from "express";
import { clerkClient } from "@clerk/express";

import { prisma } from '../lib/prisma.js';
import apiError  from "../utils/apiError.js";

export const ensureAppUser = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const clerkId = res.locals.clerkUserId as string;

    const existingUser = await prisma.user.findUnique({
        where: { clerkId },
    });

    if (existingUser) {
        res.locals.appUser = existingUser;
        return next();
    }

    const clerkUser = await clerkClient.users.getUser(clerkId);

    const primaryEmail = clerkUser.emailAddresses.find(
        (email) => email.id === clerkUser.primaryEmailAddressId
    )?.emailAddress;

    if (!primaryEmail) {
        throw new apiError(400, "A verified account email is required");
    }

    const primaryPhone = clerkUser.phoneNumbers.find(
        (phone) => phone.id === clerkUser.primaryPhoneNumberId
    )?.phoneNumber;

    const appUser = await prisma.user.upsert({
        where: { clerkId },
        update: {},
        create: {
            clerkId,
            email: primaryEmail,
            phone: primaryPhone ?? null,
        },
    });

    res.locals.appUser = appUser;

    next();
};