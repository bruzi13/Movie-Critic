import { z } from 'zod';
import { userRoles } from './User';

export const changeRoleSchema = z.object({ role: z.enum(userRoles) });

export type ChangeRole = z.infer<typeof changeRoleSchema>;
