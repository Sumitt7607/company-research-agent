import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

describe('Health and Settings Endpoints', () => {
  const app = createApp();

  it('GET /api/health returns structured status without exposing secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('status');
    expect(res.body.data).toHaveProperty('database');
    expect(res.body.data).toHaveProperty('integrations');
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('sk-');
    expect(serialized).not.toContain('tvly-');
  });

  it('GET /api/settings and PATCH /api/settings update runtime configuration safely', async () => {
    const getRes = await request(app).get('/api/settings');
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.settings).toHaveProperty('aiProvider');

    const patchRes = await request(app)
      .patch('/api/settings')
      .send({ maxSearchCalls: 12 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.settings.maxSearchCalls).toBe(12);
  });
});
