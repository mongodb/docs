import { NextResponse } from 'next/server';
import { getProductionStore } from '@/mdx-utils/blob-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const store = getProductionStore();
  // We do not want to publicly expose the ability to clear all blobs in production.
  // This is meant for use in local development only
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json({ error: 'Not available' }, { status: 404 });
  }

  try {
    const { deletedBlobs } = await store.deleteAll();
    return NextResponse.json({ deletedBlobs });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
