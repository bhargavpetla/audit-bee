import 'server-only';
import { createHash, randomBytes } from 'crypto';
import { cookies } from 'next/headers';
import { query, SCHEMA } from './db';
import { HttpError } from './http';
import { SessionUser } from '@/lib/types';

export const SESSION_COOKIE = 'ab_session';
const SESSION_DAYS = 14;

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('base64url');

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await query(
    `insert into ${SCHEMA}.sessions (id, user_id, expires_at) values ($1, $2, $3)`,
    [hashToken(token), userId, expires.toISOString()]
  );
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await query(`delete from ${SCHEMA}.sessions where id = $1`, [hashToken(token)]);
  }
  jar.delete(SESSION_COOKIE);
}

/** End every other session a user has, e.g. after a password reset */
export async function destroyUserSessions(userId: string) {
  await query(`delete from ${SCHEMA}.sessions where user_id = $1`, [userId]);
}

/** The signed-in user, or null. Disabled accounts count as signed out. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const rows = await query<{
    id: string;
    email: string;
    name: string;
    role: SessionUser['role'];
    last_seen_at: string | null;
  }>(
    `select u.id, u.email, u.name, u.role, u.last_seen_at
       from ${SCHEMA}.sessions s
       join ${SCHEMA}.users u on u.id = s.user_id
      where s.id = $1 and s.expires_at > now() and u.active`,
    [hashToken(token)]
  );
  const row = rows[0];
  if (!row) return null;

  // "Last seen" drives the admin's team view; a minute's precision is plenty
  const seen = row.last_seen_at ? new Date(row.last_seen_at).getTime() : 0;
  if (Date.now() - seen > 60_000) {
    query(`update ${SCHEMA}.users set last_seen_at = now() where id = $1`, [row.id]).catch(
      () => {}
    );
  }

  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, 'Your session has ended. Sign in again.');
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== 'admin') {
    throw new HttpError(403, 'Only an admin can do that.');
  }
  return user;
}
