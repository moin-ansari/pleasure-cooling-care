import { z } from "./z";

export const LoginSchema = z.object({
    email: z.string().email({
        message: "Email is requied",
    }),
    password: z.string().min(1, {
        message: "Password is required",
    }),
});
