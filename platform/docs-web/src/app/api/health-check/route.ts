import type { NextRequest } from 'next/server';
import { runHealthCheck } from '@/health-check/run';
import { acquireRunLock } from '@/health-check/state';

export const dynamic = 'force-dynamic';
// Checking ~700 pages with retries can take several minutes. 800s is the
// longest a function can run on a Pro plan with Fluid compute.
export const maxDuration = 800;

/**
 * Vercel cron entry point (schedule in vercel.json). Vercel sends
 * `Authorization: Bearer $CRON_SECRET` when the `CRON_SECRET` env var is set.
 * Crons only fire for production deployments.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const acquired = await acquireRunLock();
  if (!acquired) {
    return new Response('Skipped — another run is already in progress', { status: 200 });
  }

  return runHealthCheck();
}
