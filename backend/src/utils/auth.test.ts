import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import {
  hashPassword,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from './auth.js';

describe('Auth utilities and endpoints', () => {
  it('hashes and verifies passwords safely with scrypt', () => {
    const hash = hashPassword('super-secret-123');
    expect(hash).toContain(':');
    expect(verifyPassword('super-secret-123', hash)).toBe(true);
    expect(verifyPassword('wrong-password', hash)).toBe(false);
    expect(verifyPassword('anything', 'invalid-hash')).toBe(false);
  });

  it('signs and verifies HMAC-SHA256 auth tokens', () => {
    const token = signAuthToken({ id: 'user_123', email: 'alice@example.com' });
    const decoded = verifyAuthToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.sub).toBe('user_123');
    expect(decoded?.email).toBe('alice@example.com');

    // Tampered token must fail verification
    const parts = token.split('.');
    const tampered = `${parts[0]}.${parts[1]}.tamperedsig`;
    expect(verifyAuthToken(tampered)).toBeNull();
    expect(verifyAuthToken('not-a-jwt')).toBeNull();
  });

  it('GET /api/auth/me returns higher search limit for authenticated email vs guest', async () => {
    const app = createApp();

    const guestRes = await request(app)
      .get('/api/auth/me')
      .set('X-Guest-Id', 'test-guest-1');
    expect(guestRes.status).toBe(200);
    expect(guestRes.body.success).toBe(true);
    expect(guestRes.body.data.user).toBeNull();
    expect(guestRes.body.data.quota.tier).toBe('guest');
    expect(guestRes.body.data.quota.limit).toBe(3);
    expect(guestRes.body.data.quota.authenticatedLimit).toBe(25);

    const token = signAuthToken({ id: 'user_abc', email: 'pro@company.com' });
    const authRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(authRes.status).toBe(200);
    expect(authRes.body.success).toBe(true);
    expect(authRes.body.data.user.email).toBe('pro@company.com');
    expect(authRes.body.data.quota.tier).toBe('authenticated');
    expect(authRes.body.data.quota.limit).toBe(25);
    expect(authRes.body.data.quota.limit).toBeGreaterThan(guestRes.body.data.quota.limit);
  });
});
