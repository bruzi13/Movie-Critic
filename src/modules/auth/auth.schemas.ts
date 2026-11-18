import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email());

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[\w.-]+$/, 'May contain only letters, digits, dots, dashes and underscores'),
  email,
  password: z
    .string()
    .min(8)
    .refine((password) => Buffer.byteLength(password) <= 72, 'Must be at most 72 bytes')
    .regex(/[A-Za-z]/, 'Must contain a letter')
    .regex(/\d/, 'Must contain a digit'),
});

export const loginSchema = z.object({ email, password: z.string().min(1) });

export type Registration = z.infer<typeof registerSchema>;
export type Credentials = z.infer<typeof loginSchema>;
