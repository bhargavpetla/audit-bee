import { NextResponse } from 'next/server';
import { destroySession } from '@/lib/server/auth';
import { route } from '@/lib/server/http';

export const POST = route(async () => {
  await destroySession();
  return NextResponse.json({ ok: true });
});
