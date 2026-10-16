import { prisma } from "../lib/prisma.js";

const userProfileSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  createdAt: true,
} as const;

const getUserById = async (userId: string) =>
  prisma.user.findUnique({
    where: { id: userId },
    select: userProfileSelect,
  });

const getUserByEmail = async (email: string) =>
  prisma.user.findUnique({
    where: { email },
    select: userProfileSelect,
  });

export { getUserByEmail, getUserById };