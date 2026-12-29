/**
 * Run lock and index-page list for the health check, kept in the health-check
 * blob store (see `getHealthCheckStore`).
 */

import { getHealthCheckStore } from '@/mdx-utils/blob-store';
import { INDEX_PAGES } from './top-pages';

export const HEALTH_CHECK_BLOB_KEY = 'index-pages';

// Key used to prevent duplicate/overlapping runs. The run releases it
// explicitly (see releaseRunLock) as soon as it finishes, so under normal
// operation the lock is only held for the duration of an in-flight run.
//
// LOCK_WINDOW_MS is a crash-safety fallback for the case where the function is
// hard-killed before its release-the-lock cleanup can run. It is just over the
// route's 800s `maxDuration` and intentionally longer than the 10-minute
// schedule interval: if release ever silently fails, skipping one cycle is the
// tradeoff for not double-running an overlapping job.
export const LOCK_KEY = 'run-lock';
export const LOCK_WINDOW_MS = 14 * 60 * 1_000;

/**
 * Returns true if this invocation should proceed, false if another invocation
 * acquired the lock recently and this one should exit early.
 */
export async function acquireRunLock(): Promise<boolean> {
  try {
    const store = getHealthCheckStore();
    const raw = await store.get(LOCK_KEY, { type: 'text' });
    const existing = raw ? (JSON.parse(raw) as { ts?: unknown }) : null;
    if (existing && typeof existing.ts === 'number' && Date.now() - existing.ts < LOCK_WINDOW_MS) {
      console.log(`[health-check] run lock held by another instance (age ${Math.round((Date.now() - existing.ts) / 1000)}s) — skipping`);
      return false;
    }
    await store.set(LOCK_KEY, JSON.stringify({ ts: Date.now() }));
    return true;
  } catch (err) {
    // If blob storage is unavailable, allow the run rather than silently skipping.
    console.warn('[health-check] Failed to check/write run lock — proceeding anyway:', err);
    return true;
  }
}

export async function releaseRunLock(): Promise<void> {
  try {
    await getHealthCheckStore().delete(LOCK_KEY);
  } catch (err) {
    // Not fatal — the lock will still self-heal once LOCK_WINDOW_MS elapses.
    console.warn('[health-check] Failed to release run lock — it will self-expire:', err);
  }
}

/**
 * Loads index-page URLs from the health-check blob store. Falls back to the
 * hardcoded INDEX_PAGES constant if the blob is unavailable or empty so the
 * health check never silently stops running.
 */
export async function loadIndexPages(): Promise<string[]> {
  try {
    const raw = await getHealthCheckStore().get(HEALTH_CHECK_BLOB_KEY, { type: 'text' });
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (Array.isArray(data) && data.length > 0) {
      console.log(`[health-check] loaded ${data.length} index pages from the health-check blob store`);
      return data as string[];
    }
    console.warn('[health-check] health-check blob store has no index pages — falling back to hardcoded INDEX_PAGES');
  } catch (err) {
    console.warn('[health-check] Failed to load index pages from blob store — falling back to hardcoded INDEX_PAGES:', err);
  }
  return INDEX_PAGES;
}
