/**
 * @jest-environment node
 */
import type { NextRequest } from 'next/server';
import { GET } from '@/app/api/health-check/route';

const mockAcquireRunLock = jest.fn();
const mockRunHealthCheck = jest.fn();

jest.mock('@/health-check/state', () => ({ acquireRunLock: () => mockAcquireRunLock() }));
jest.mock('@/health-check/run', () => ({ runHealthCheck: () => mockRunHealthCheck() }));

const request = (authorization?: string) =>
  new Request('http://localhost/api/health-check', {
    headers: authorization ? { authorization } : {},
  }) as unknown as NextRequest;

describe('GET /api/health-check', () => {
  const originalSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CRON_SECRET = 's3cret';
    mockAcquireRunLock.mockResolvedValue(true);
    mockRunHealthCheck.mockResolvedValue(new Response('OK', { status: 200 }));
  });

  afterAll(() => {
    process.env.CRON_SECRET = originalSecret;
  });

  it('rejects requests without the cron secret', async () => {
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request('Bearer wrong'))).status).toBe(401);
    expect(mockRunHealthCheck).not.toHaveBeenCalled();
  });

  it('rejects every request when CRON_SECRET is unset', async () => {
    delete process.env.CRON_SECRET;
    expect((await GET(request('Bearer undefined'))).status).toBe(401);
  });

  it('skips the run when another run holds the lock', async () => {
    mockAcquireRunLock.mockResolvedValue(false);

    const res = await GET(request('Bearer s3cret'));

    expect(res.status).toBe(200);
    expect(await res.text()).toMatch(/Skipped/);
    expect(mockRunHealthCheck).not.toHaveBeenCalled();
  });

  it('runs the health check when authorized and the lock is free', async () => {
    const res = await GET(request('Bearer s3cret'));

    expect(res.status).toBe(200);
    expect(mockRunHealthCheck).toHaveBeenCalledTimes(1);
  });
});
