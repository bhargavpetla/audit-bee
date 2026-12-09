import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { createSession, destroyUserSessions, requireUser } from '@/lib/server/auth';
import { HttpError, readJson, route } from '@/lib/server/http';
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from '@/lib/server/passwords';

/** Change your own password. Signs out every other device. */
export const POST = route(async (request: Request) => {
  const user = await requireUser();
  const { current, next } = await readJson<{ current?: string; next?: string }>(request);

  if (!next || next.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(400, `Use at least ${MIN_PASSWORD_LENGTH} characters for the new password.`);
  }

  const rows = await query<{ password_hash: string }>(
    `select password_hash from ${SCHEMA}.users where id = $1`,
    [user.id]
  );
  if (!rows[0] || !(await verifyPassword(String(current || ''), rows[0].password_hash))) {
    throw new HttpError(400, 'Your current password is not right.');
  }

  await query(`update ${SCHEMA}.users set password_hash = $2 where id = $1`, [
    user.id,
    await hashPassword(next),
  ]);
  await destroyUserSessions(user.id);
  await createSession(user.id);
  return NextResponse.json({ ok: true });
});
