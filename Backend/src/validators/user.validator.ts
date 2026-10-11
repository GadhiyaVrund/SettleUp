import { z } from "zod";

export const profileValidator = z.object({
    email: z.string().trim().email({ message: "Invalid email address" }),
    phone: z.string().trim().min(1, { message: "Phone cannot be empty" }).max(32).nullable().optional(),
}).strict();