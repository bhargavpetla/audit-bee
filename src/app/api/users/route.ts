import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { requireAdmin } from '@/lib/server/auth';
import { HttpError, readJson, route } from '@/lib/server/http';
import { generatePassword, hashPassword, MIN_PASSWORD_LENGTH } from '@/lib/server/passwords';
import { Role, TeamMember } from '@/lib/types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const GET = route(async () => {
  await requireAdmin();
  const rows = await query<{
    id: string;
    email: string;
    name: string;
    role: Role;
    active: boolean;
    created_at: string;
    last_seen_at: string | null;
    assignment_count: number;
  }>(
    `select u.id, u.email, u.name, u.role, u.active, u.created_at, u.last_seen_at,
            (select count(*)::int from ${SCHEMA}.assignments a where a.assignee_id = u.id) as assignment_count
       from ${SCHEMA}.users u
      order by u.active desc, u.role, u.name`
  );
  const users: TeamMember[] = rows.map((r) => ({
    id: r.id,
    email: r.email,
    name: r.name,
    role: r.role,
    active: r.active,
    createdAt: new Date(r.created_at).toISOString(),
    lastSeenAt: r.last_seen_at ? new Date(r.last_seen_at).toISOString() : null,
    assignmentCount: r.assignment_count,
  }));
  return NextResponse.json({ users });
});

/** Add a person. Returns their temporary password once; it is never shown again. */
export const POST = route(async (request: Request) => {
  await requireAdmin();
  const body = await readJson<{ name?: string; email?: string; role?: Role; password?: string }>(
    request
  );
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const role: Role = body.role === 'admin' ? 'admin' : 'employee';
  const password = body.password?.trim() || generatePassword();

  if (!name) throw new HttpError(400, 'Add their name.');
  if (!EMAIL.test(email)) throw new HttpError(400, 'That email address does not look right.');
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(400, `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`);
  }

  const rows = await query<{ id: string }>(
    `insert into ${SCHEMA}.users (email, name, role, password_hash)
     values ($1, $2, $3, $4)
     on conflict (email) do nothing
     returning id`,
    [email, name, role, await hashPassword(password)]
  );
  if (!rows[0]) throw new HttpError(409, 'Someone with that email is already on the team.');

  return NextResponse.json({ id: rows[0].id, password });
});
