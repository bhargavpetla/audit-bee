import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { destroyUserSessions, requireAdmin } from '@/lib/server/auth';
import { assertUuid, HttpError, readJson, route } from '@/lib/server/http';
import { generatePassword, hashPassword } from '@/lib/server/passwords';
import { Role } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };

/**
 * Admin changes to a person: rename, change role, switch the account off or
 * on, or reset the password (the new temporary password is returned once).
 */
export const PATCH = route(async (request: Request, { params }: Params) => {
  const admin = await requireAdmin();
  const { id } = await params;
  assertUuid(id, 'person');
  const body = await readJson<{
    name?: string;
    role?: Role;
    active?: boolean;
    resetPassword?: boolean;
  }>(request);

  const rows = await query<{ id: string; role: Role; active: boolean }>(
    `select id, role, active from ${SCHEMA}.users where id = $1`,
    [id]
  );
  const target = rows[0];
  if (!target) throw new HttpError(404, 'That person is not on the team.');

  const self = id === admin.id;
  if (self && (body.active === false || body.role === 'employee')) {
    throw new HttpError(400, 'You cannot switch off or demote your own account.');
  }

  // Never leave the workspace without an admin
  if (target.role === 'admin' && (body.role === 'employee' || body.active === false)) {
    const others = await query(
      `select 1 from ${SCHEMA}.users where role = 'admin' and active and id <> $1 limit 1`,
      [id]
    );
    if (others.length === 0) throw new HttpError(400, 'There has to be at least one active admin.');
  }

  if (typeof body.name === 'string') {
    const name = body.name.trim();
    if (!name) throw new HttpError(400, 'A name cannot be empty.');
    await query(`update ${SCHEMA}.users set name = $2 where id = $1`, [id, name]);
  }
  if (body.role === 'admin' || body.role === 'employee') {
    await query(`update ${SCHEMA}.users set role = $2 where id = $1`, [id, body.role]);
  }
  if (typeof body.active === 'boolean') {
    await query(`update ${SCHEMA}.users set active = $2 where id = $1`, [id, body.active]);
    if (!body.active) await destroyUserSessions(id);
  }

  let password: string | undefined;
  if (body.resetPassword) {
    password = generatePassword();
    await query(
      `update ${SCHEMA}.users set password_hash = $2, failed_logins = 0, locked_until = null where id = $1`,
      [id, await hashPassword(password)]
    );
    await destroyUserSessions(id);
  }

  return NextResponse.json({ ok: true, password });
});
