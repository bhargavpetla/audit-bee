import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { requireAdmin, requireUser } from '@/lib/server/auth';
import { HttpError, readJson, route } from '@/lib/server/http';
import { deleteBlobs } from '@/lib/server/blob';
import {
  canSeeDocument,
  getAccess,
  loadAssignments,
  loadAudit,
  loadDocuments,
  sectionsWithStatus,
  toDocumentInfo,
  visibleSections,
} from '@/lib/server/audits';
import { AuditDetail } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };

/**
 * The workspace's data: the sections this person may see (with verdicts),
 * their assignments, and the evidence documents that apply to them.
 */
export const GET = route(async (_request: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const audit = await loadAudit(id);
  const access = await getAccess(user, audit);
  const sections = await sectionsWithStatus(audit);
  const docs = await loadDocuments(audit.id);

  const detail: AuditDetail = {
    audit: {
      id: audit.id,
      name: audit.name,
      guideTitle: audit.guide_title,
      guideFileName: audit.guide_file_name,
      createdAt: new Date(audit.created_at).toISOString(),
    },
    sections: visibleSections(access, sections),
    assignments: await loadAssignments(
      audit.id,
      sections,
      docs,
      access.isAdmin ? undefined : user.id
    ),
    documents: docs
      .filter((d) => canSeeDocument(access, sections, d.section_id))
      .map(toDocumentInfo),
  };
  return NextResponse.json(detail);
});

/** Rename an audit */
export const PATCH = route(async (request: Request, { params }: Params) => {
  await requireAdmin();
  const { id } = await params;
  const audit = await loadAudit(id);
  const { name } = await readJson<{ name?: string }>(request);
  const trimmed = String(name || '').trim();
  if (!trimmed) throw new HttpError(400, 'An audit needs a name.');
  await query(`update ${SCHEMA}.audits set name = $2, updated_at = now() where id = $1`, [
    audit.id,
    trimmed.slice(0, 200),
  ]);
  return NextResponse.json({ ok: true });
});

/** Delete an audit with its assignments, verdicts, chats and files */
export const DELETE = route(async (_request: Request, { params }: Params) => {
  await requireAdmin();
  const { id } = await params;
  const audit = await loadAudit(id);
  const files = await query<{ blob_url: string }>(
    `select blob_url from ${SCHEMA}.documents where audit_id = $1`,
    [audit.id]
  );
  await query(`delete from ${SCHEMA}.audits where id = $1`, [audit.id]);
  await deleteBlobs([audit.guide_blob_url, ...files.map((f) => f.blob_url)]);
  return NextResponse.json({ ok: true });
});
