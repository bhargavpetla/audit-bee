import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { requireAdmin } from '@/lib/server/auth';
import { assertUuid, HttpError, readJson, route } from '@/lib/server/http';
import { loadAudit, logActivity } from '@/lib/server/audits';
import { findSection, isWithin, topmost } from '@/lib/sections';

type Params = { params: Promise<{ id: string }> };

/**
 * Assign one or more sections to a person. Each section brings its
 * sub-sections with it, and no part of the guide can have two owners.
 */
export const POST = route(async (request: Request, { params }: Params) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const audit = await loadAudit(id);
  const body = await readJson<{
    sectionIds?: string[];
    assigneeId?: string;
    dueDate?: string | null;
    instructions?: string;
  }>(request);

  const assigneeId = String(body.assigneeId || '');
  assertUuid(assigneeId, 'person');
  const people = await query<{ name: string }>(
    `select name from ${SCHEMA}.users where id = $1 and active`,
    [assigneeId]
  );
  if (!people[0]) throw new HttpError(400, 'Choose someone on the team to assign this to.');

  const requested = (body.sectionIds || []).filter(
    (s) => typeof s === 'string' && findSection(audit.sections, s)
  );
  const sectionIds = topmost(audit.sections, [...new Set(requested)]);
  if (sectionIds.length === 0) throw new HttpError(400, 'Pick at least one section.');

  const dueDate = body.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate) ? body.dueDate : null;
  const instructions = String(body.instructions || '').trim().slice(0, 4000);

  const existing = await query<{ section_id: string; name: string }>(
    `select a.section_id, u.name from ${SCHEMA}.assignments a
       join ${SCHEMA}.users u on u.id = a.assignee_id
      where a.audit_id = $1`,
    [audit.id]
  );
  const clashes = sectionIds.flatMap((s) =>
    existing
      .filter(
        (e) => isWithin(audit.sections, e.section_id, s) || isWithin(audit.sections, s, e.section_id)
      )
      .map((e) => `${e.section_id} (${e.name})`)
  );
  if (clashes.length > 0) {
    throw new HttpError(
      409,
      `Part of that is already assigned: ${[...new Set(clashes)].join(', ')}. Reassign or remove those first.`
    );
  }

  await query(
    `insert into ${SCHEMA}.assignments
            (audit_id, section_id, assignee_id, assigned_by, instructions, due_date)
     select $1::uuid, s, $2::uuid, $3::uuid, $4, $5::date from unnest($6::text[]) as s`,
    [audit.id, assigneeId, admin.id, instructions, dueDate, sectionIds]
  );
  await Promise.all(
    sectionIds.map((sectionId) =>
      logActivity(audit.id, admin.id, 'assigned', { sectionId, assignee: people[0].name })
    )
  );

  return NextResponse.json({ assigned: sectionIds });
});
