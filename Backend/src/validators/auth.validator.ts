import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email("Invalid email address");
const passwordSchema = z.string().min(8, "Password must be at least 8 characters long").max(128, "Password is too long");

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
    email: emailSchema,
    phone: z.string().trim().min(1, "Phone cannot be empty").max(32, "Phone is too long").nullable().optional(),
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const refreshTokenSchema = z
  .object({
    refreshToken: z.string().trim().min(32, "Refresh token is required").max(512, "Refresh token is too long"),
  })
  .strict();

export const logoutSchema = z
  .object({
    refreshToken: z.string().trim().min(32, "Refresh token is required").max(512, "Refresh token is too long"),
  })
  .strict();
