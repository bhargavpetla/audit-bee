import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { createSession } from '@/lib/server/auth';
import { HttpError, readJson, route } from '@/lib/server/http';
import { hashPassword, verifyPassword } from '@/lib/server/passwords';

const MAX_FAILURES = 8;
const LOCK_MINUTES = 15;

// Compared against when the email is unknown, so a miss takes as long as a hit
let decoy: Promise<string> | null = null;

export const POST = route(async (request: Request) => {
  const body = await readJson<{ email?: string; password?: string }>(request);
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!email || !password) {
    throw new HttpError(400, 'Enter your email and password.');
  }

  const rows = await query<{
    id: string;
    email: string;
    name: string;
    role: 'admin' | 'employee';
    password_hash: string;
    active: boolean;
    failed_logins: number;
    locked: boolean;
  }>(
    `select id, email, name, role, password_hash, active, failed_logins,
            coalesce(locked_until > now(), false) as locked
       from ${SCHEMA}.users where email = $1`,
    [email]
  );
  const user = rows[0];

  if (!user) {
    decoy ??= hashPassword('decoy-password-for-timing');
    await verifyPassword(password, await decoy);
    throw new HttpError(401, 'That email and password do not match.');
  }
  if (user.locked) {
    throw new HttpError(
      429,
      `Too many attempts. Try again in ${LOCK_MINUTES} minutes, or ask your admin to reset your password.`
    );
  }

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    await query(
      `update ${SCHEMA}.users
          set failed_logins = failed_logins + 1,
              locked_until = case when failed_logins + 1 >= $2
                                  then now() + ($3 || ' minutes')::interval end
        where id = $1`,
      [user.id, MAX_FAILURES, String(LOCK_MINUTES)]
    );
    throw new HttpError(401, 'That email and password do not match.');
  }
  if (!user.active) {
    throw new HttpError(403, 'This account has been switched off. Ask your admin to turn it back on.');
  }

  await query(
    `update ${SCHEMA}.users set failed_logins = 0, locked_until = null, last_seen_at = now() where id = $1`,
    [user.id]
  );
  await createSession(user.id);

  return NextResponse.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
});
