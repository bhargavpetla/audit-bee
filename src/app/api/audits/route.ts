import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { requireAdmin, requireUser } from '@/lib/server/auth';
import { HttpError, readJson, route } from '@/lib/server/http';
import { assertOwnBlob, BLOB_ROOT, deleteBlobs, GUIDE_MAX_BYTES, readBlob } from '@/lib/server/blob';
import { auditSummaries, logActivity } from '@/lib/server/audits';
import { parseDocument } from '@/lib/document-parser';
import { parseGuideText } from '@/lib/guide-parser';
import { collectItems } from '@/lib/sections';

export const maxDuration = 120;

/** Admins see every audit; team members only those with work assigned to them */
export const GET = route(async () => {
  const user = await requireUser();
  return NextResponse.json({ audits: await auditSummaries(user) });
});

/**
 * Start an audit from a program guide the admin has just uploaded to Blob:
 * read it, split it into sections and evidence items, and store the result.
 */
export const POST = route(async (request: Request) => {
  const admin = await requireAdmin();
  const body = await readJson<{ url?: string; fileName?: string; name?: string }>(request);
  const url = String(body.url || '');
  const fileName = String(body.fileName || '').trim() || 'Program guide';
  assertOwnBlob(url, `${BLOB_ROOT}/guides`);

  let rawText: string;
  try {
    rawText = await parseDocument(await readBlob(url, GUIDE_MAX_BYTES), fileName);
  } catch (err) {
    await deleteBlobs([url]);
    if (err instanceof HttpError) throw err;
    console.error('[Audit Bee] guide extraction failed', err);
    throw new HttpError(422, 'That file could not be read. Try a PDF or DOCX with selectable text.');
  }

  const parsed = parseGuideText(rawText);
  const totalEvidence = collectItems(parsed.sections).length;
  if (parsed.sections.length === 0) {
    await deleteBlobs([url]);
    throw new HttpError(
      422,
      'No sections or control points were found in that guide. Check it is the program guide itself, with selectable text.'
    );
  }

  const name = String(body.name || '').trim() || parsed.title || fileName;
  const rows = await query<{ id: string }>(
    `insert into ${SCHEMA}.audits
            (name, guide_title, guide_file_name, guide_blob_url, raw_text, sections, total_evidence, created_by)
     values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
     returning id`,
    [
      name.slice(0, 200),
      parsed.title || fileName,
      fileName,
      url,
      rawText,
      JSON.stringify(parsed.sections),
      totalEvidence,
      admin.id,
    ]
  );
  await logActivity(rows[0].id, admin.id, 'audit_created', { fileName });

  return NextResponse.json({
    id: rows[0].id,
    sectionCount: parsed.sections.length,
    totalEvidence,
  });
});
