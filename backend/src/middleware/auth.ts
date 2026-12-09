import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { getDatabaseStatus } from '../database/connection.js';
import { ResearchRunModel } from '../models/ResearchRun.js';
import { UserModel } from '../models/User.js';
import { verifyAuthToken } from '../utils/auth.js';

export interface AuthUserContext {
  id: string;
  email: string;
  name: string;
  searchLimit: number;
}

export interface SearchQuotaInfo {
  tier: 'guest' | 'authenticated';
  used: number;
  limit: number;
  remaining: number;
  guestLimit: number;
  authenticatedLimit: number;
  resetsAt: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUserContext;
      guestId?: string;
    }
  }
}

export function extractGuestId(req: Request): string {
  const headerVal = req.headers['x-guest-id'];
  if (typeof headerVal === 'string') {
    const trimmed = headerVal.trim().slice(0, 80);
    if (trimmed.length >= 4) {
      return `guest:${trimmed}`;
    }
  }
  const ip = req.ip || req.socket?.remoteAddress || 'anonymous';
  return `ip:${ip}`;
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  req.guestId = extractGuestId(req);

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    next();
    return;
  }

  if (getDatabaseStatus().connected) {
    try {
      const user = await UserModel.findById(payload.sub).lean();
      if (user) {
        req.authUser = {
          id: String(user._id),
          email: user.email,
          name: user.name,
          searchLimit: user.searchLimit ?? env.USER_SEARCH_LIMIT,
        };
      }
    } catch {
      // Ignore DB lookup errors in optionalAuth
    }
  } else {
    req.authUser = {
      id: payload.sub,
      email: payload.email,
      name: payload.email.split('@')[0] || 'User',
      searchLimit: env.USER_SEARCH_LIMIT,
    };
  }

  next();
}

export function getUtcDayWindow(): { startOfDay: Date; resetsAt: string } {
  const now = new Date();
  const startOfDay = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
  const nextDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
  return {
    startOfDay,
    resetsAt: nextDay.toISOString(),
  };
}

export async function getSearchQuotaForRequest(req: Request): Promise<SearchQuotaInfo> {
  const { startOfDay, resetsAt } = getUtcDayWindow();
  const guestLimit = env.GUEST_SEARCH_LIMIT;
  const authenticatedLimit = req.authUser?.searchLimit ?? env.USER_SEARCH_LIMIT;

  if (!getDatabaseStatus().connected) {
    const limit = req.authUser ? authenticatedLimit : guestLimit;
    return {
      tier: req.authUser ? 'authenticated' : 'guest',
      used: 0,
      limit,
      remaining: limit,
      guestLimit,
      authenticatedLimit,
      resetsAt,
    };
  }

  if (req.authUser) {
    const used = await ResearchRunModel.countDocuments({
      userEmail: req.authUser.email,
      createdAt: { $gte: startOfDay },
    });
    return {
      tier: 'authenticated',
      used,
      limit: authenticatedLimit,
      remaining: Math.max(0, authenticatedLimit - used),
      guestLimit,
      authenticatedLimit,
      resetsAt,
    };
  }

  const guestId = req.guestId || extractGuestId(req);
  const used = await ResearchRunModel.countDocuments({
    userEmail: null,
    guestId,
    createdAt: { $gte: startOfDay },
  });

  return {
    tier: 'guest',
    used,
    limit: guestLimit,
    remaining: Math.max(0, guestLimit - used),
    guestLimit,
    authenticatedLimit,
    resetsAt,
  };
}
