import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { getSearchQuotaForRequest } from '../middleware/auth.js';
import { UserModel } from '../models/User.js';
import { hashPassword, signAuthToken, verifyPassword } from '../utils/auth.js';

function toPublicUser(user: {
  _id: unknown;
  email: string;
  name: string;
  searchLimit?: number;
}) {
  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    searchLimit: user.searchLimit ?? env.USER_SEARCH_LIMIT,
  };
}

export async function registerUser(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password, name } = req.body as {
      email: string;
      password: string;
      name?: string;
    };

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new AppError(
        'An account with this email already exists. Please sign in instead.',
        409,
        'EMAIL_ALREADY_EXISTS'
      );
    }

    const displayName =
      (name && name.trim()) || normalizedEmail.split('@')[0] || 'User';
    const passwordHash = hashPassword(password);

    const created = await UserModel.create({
      email: normalizedEmail,
      name: displayName,
      passwordHash,
      searchLimit: env.USER_SEARCH_LIMIT,
    });

    const publicUser = toPublicUser(created);
    const token = signAuthToken({ id: publicUser.id, email: publicUser.email });
    req.authUser = publicUser;
    const quota = await getSearchQuotaForRequest(req);

    res.status(201).json({
      success: true,
      data: {
        token,
        user: publicUser,
        quota,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function loginUser(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body as {
      email: string;
      password: string;
    };

    const normalizedEmail = email.trim().toLowerCase();
    const user = await UserModel.findOne({ email: normalizedEmail });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const publicUser = toPublicUser(user);
    const token = signAuthToken({ id: publicUser.id, email: publicUser.email });
    req.authUser = publicUser;
    const quota = await getSearchQuotaForRequest(req);

    res.json({
      success: true,
      data: {
        token,
        user: publicUser,
        quota,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCurrentUser(req: Request, res: Response, next: NextFunction) {
  try {
    const quota = await getSearchQuotaForRequest(req);
    res.json({
      success: true,
      data: {
        user: req.authUser ?? null,
        quota,
      },
    });
  } catch (err) {
    next(err);
  }
}
