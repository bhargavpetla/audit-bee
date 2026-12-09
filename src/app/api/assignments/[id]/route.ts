import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { requireAdmin, requireUser } from '@/lib/server/auth';
import { assertUuid, HttpError, readJson, route } from '@/lib/server/http';
import { logActivity } from '@/lib/server/audits';
import { AssignmentStatus } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };

interface Row {
  id: string;
  audit_id: string;
  section_id: string;
  assignee_id: string;
  assignee_name: string;
  status: AssignmentStatus;
}

async function load(id: string): Promise<Row> {
  assertUuid(id, 'assignment');
  const rows = await query<Row>(
    `select a.id, a.audit_id, a.section_id, a.assignee_id, u.name as assignee_name, a.status
       from ${SCHEMA}.assignments a join ${SCHEMA}.users u on u.id = a.assignee_id
      where a.id = $1`,
    [id]
  );
  if (!rows[0]) throw new HttpError(404, 'That assignment no longer exists.');
  return rows[0];
}

const OPEN: AssignmentStatus[] = ['assigned', 'in_progress', 'changes_requested'];

/**
 * The assignee can submit their section for review. The admin can approve it,
 * send it back with a note, reassign it, or change the due date and brief.
 */
export const PATCH = route(async (request: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const row = await load(id);
  const body = await readJson<{
    status?: AssignmentStatus;
    reviewNote?: string;
    assigneeId?: string;
    dueDate?: string | null;
    instructions?: string;
  }>(request);

  if (user.role !== 'admin') {
    if (row.assignee_id !== user.id) throw new HttpError(404, 'That assignment no longer exists.');
    if (body.status !== 'submitted' || Object.keys(body).length !== 1) {
      throw new HttpError(403, 'Only an admin can change that.');
    }
    if (!OPEN.includes(row.status)) {
      throw new HttpError(409, 'This section has already been submitted.');
    }
    await query(
      `update ${SCHEMA}.assignments set status = 'submitted', updated_at = now() where id = $1`,
      [row.id]
    );
    await logActivity(row.audit_id, user.id, 'submitted', { sectionId: row.section_id });
    return NextResponse.json({ ok: true });
  }

  // --- admin ---
  if (body.assigneeId && body.assigneeId !== row.assignee_id) {
    assertUuid(body.assigneeId, 'person');
    const people = await query<{ name: string }>(
      `select name from ${SCHEMA}.users where id = $1 and active`,
      [body.assigneeId]
    );
    if (!people[0]) throw new HttpError(400, 'Choose someone on the team.');
    await query(
      `update ${SCHEMA}.assignments
          set assignee_id = $2, status = case when status = 'approved' then status else 'assigned' end,
              updated_at = now()
        where id = $1`,
      [row.id, body.assigneeId]
    );
    await logActivity(row.audit_id, user.id, 'reassigned', {
      sectionId: row.section_id,
      assignee: people[0].name,
    });
  }

  if (body.dueDate !== undefined) {
    const due = body.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate) ? body.dueDate : null;
    await query(
      `update ${SCHEMA}.assignments set due_date = $2::date, updated_at = now() where id = $1`,
      [row.id, due]
    );
  }
  if (typeof body.instructions === 'string') {
    await query(
      `update ${SCHEMA}.assignments set instructions = $2, updated_at = now() where id = $1`,
      [row.id, body.instructions.trim().slice(0, 4000)]
    );
  }

  if (body.status) {
    const allowed: AssignmentStatus[] = ['approved', 'changes_requested', 'in_progress', 'assigned'];
    if (!allowed.includes(body.status)) throw new HttpError(400, 'That status is not one an admin sets.');
    const note =
      body.status === 'changes_requested' ? String(body.reviewNote || '').trim().slice(0, 4000) : '';
    await query(
      `update ${SCHEMA}.assignments set status = $2, review_note = $3, updated_at = now() where id = $1`,
      [row.id, body.status, note]
    );
    if (body.status === 'approved' || body.status === 'changes_requested') {
      await logActivity(row.audit_id, user.id, body.status, { sectionId: row.section_id });
    }
  }

  return NextResponse.json({ ok: true });
});

/** Take a section off someone. Their uploads and verdicts stay with the audit. */
export const DELETE = route(async (_request: Request, { params }: Params) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const row = await load(id);
  await query(`delete from ${SCHEMA}.assignments where id = $1`, [row.id]);
  await logActivity(row.audit_id, admin.id, 'unassigned', {
    sectionId: row.section_id,
    assignee: row.assignee_name,
  });
  return NextResponse.json({ ok: true });
});
