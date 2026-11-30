import { z } from "zod";
import type { Role } from "@/http/models/user.model";

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export const signInSchema = z.object({
  identifier: z.string().trim().min(1, "Identifier is required"),
  password: z.string().min(8),
});

export const registerSchema = z.object({
  organizationName: z.string().min(2),
  name: z.string().min(2),
  email: emailSchema,
  password: z.string().min(8),
});

export type RegisterInput = z.infer<typeof registerSchema>;

const platformRoleSchema = z.enum(["PLATFORM_ADMIN"]);

type PlatformRole = z.infer<typeof platformRoleSchema>;

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  phoneNumber: string | null;
  phoneOwnerName: string | null;
  organizationId: string | null;
  organizationName: string | null;
  organizationRole: Role | null;
  platformRole: PlatformRole | null;
  emailVerified: string | null;
};

export type AuthEnv = {
  Variables: {
    user: AuthUser;
  };
};

export type ActionResponse = {
  message?: string;
  error?: string;
  success: boolean;
};

export const createAccountSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type CreateAccountInput = z.infer<typeof createAccountSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Please enter a valid email")),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
