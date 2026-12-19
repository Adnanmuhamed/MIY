import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

const queryRaw = vi.fn();
vi.mock('../src/lib/prisma', () => ({ prisma: { $queryRaw: queryRaw } }));

const { createApp } = await import('../src/app');
const app = createApp();

describe('GET /health', () => {
  it('returns ok when the database responds', async () => {
    queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('returns 503 when the database is down', async () => {
    queryRaw.mockRejectedValueOnce(new Error('connection refused'));
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: 'degraded', database: 'down' });
  });
});

describe('unknown routes', () => {
  it('returns a JSON 404', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
