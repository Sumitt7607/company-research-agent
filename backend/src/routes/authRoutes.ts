import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth } from '../middleware/auth.js';
import { requireDatabase, validateBody } from '../middleware/validate.js';
import {
  getCurrentUser,
  loginUser,
  registerUser,
} from '../controllers/authController.js';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(200),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(128),
  name: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(200),
  password: z.string().min(1, 'Password is required').max(128),
});

authRouter.post('/register', requireDatabase, validateBody(registerSchema), registerUser);
authRouter.post('/login', requireDatabase, validateBody(loginSchema), loginUser);
authRouter.get('/me', optionalAuth, getCurrentUser);
