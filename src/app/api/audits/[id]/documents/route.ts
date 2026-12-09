import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { requireUser } from '@/lib/server/auth';
import { HttpError, readJson, route } from '@/lib/server/http';
import {
  assertOwnBlob,
  BLOB_ROOT,
  deleteBlobs,
  EVIDENCE_MAX_BYTES,
  fileKind,
  readBlob,
} from '@/lib/server/blob';
import {
  getAccess,
  loadAudit,
  logActivity,
  markInProgress,
  requireSection,
  toDocumentInfo,
} from '@/lib/server/audits';
import { parseDocument } from '@/lib/document-parser';

export const maxDuration = 120;

type Params = { params: Promise<{ id: string }> };

/** Keeps one oversized export from crowding everything else out of the database */
const MAX_TEXT_CHARS = 1_000_000;

/**
 * Register an evidence file the browser has just uploaded to Blob: read its
 * text and file it against the section the person is working on.
 */
export const POST = route(async (request: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const audit = await loadAudit(id);
  const access = await getAccess(user, audit);
  const body = await readJson<{ url?: string; name?: string; size?: number; sectionId?: string }>(
    request
  );

  const sectionId = String(body.sectionId || '');
  requireSection(access, audit.sections, sectionId);
  const url = String(body.url || '');
  assertOwnBlob(url, `${BLOB_ROOT}/audits/${audit.id}`);
  const name = String(body.name || 'document').slice(0, 240);

  let text: string;
  let size: number;
  try {
    const buffer = await readBlob(url, EVIDENCE_MAX_BYTES);
    size = buffer.length;
    text = await parseDocument(buffer, name);
  } catch (err) {
    await deleteBlobs([url]);
    if (err instanceof HttpError) throw err;
    console.error('[Audit Bee] evidence extraction failed', err);
    throw new HttpError(422, `${name} could not be read. Try a PDF, DOCX or TXT with selectable text.`);
  }

  if (!text.trim()) {
    await deleteBlobs([url]);
    throw new HttpError(
      422,
      `${name} has no readable text. If it is a scan, export it again with text recognition switched on.`
    );
  }

  const rows = await query<{ id: string; uploaded_at: string }>(
    `insert into ${SCHEMA}.documents
            (audit_id, section_id, name, type, size, blob_url, extracted_text, uploaded_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     returning id, uploaded_at`,
    [audit.id, sectionId, name, fileKind(name), size, url, text.slice(0, MAX_TEXT_CHARS), user.id]
  );
  await Promise.all([
    logActivity(audit.id, user.id, 'document_uploaded', { sectionId, name }),
    markInProgress(audit.id, audit.sections, sectionId, { reopen: user.role !== 'admin' }),
  ]);

  return NextResponse.json(
    toDocumentInfo({
      id: rows[0].id,
      name,
      type: fileKind(name),
      size,
      section_id: sectionId,
      uploaded_by: user.id,
      uploader: user.name,
      uploaded_at: rows[0].uploaded_at,
      chars: text.length,
      preview: text.slice(0, 500),
    })
  );
});
