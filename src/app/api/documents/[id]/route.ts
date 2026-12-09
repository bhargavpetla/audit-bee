import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { requireUser } from '@/lib/server/auth';
import { HttpError, route } from '@/lib/server/http';
import { deleteBlobs } from '@/lib/server/blob';
import { logActivity, markInProgress } from '@/lib/server/audits';
import { loadVisibleDocument } from '@/lib/server/documents';

type Params = { params: Promise<{ id: string }> };

/** Remove an evidence file. People can remove their own uploads; admins any. */
export const DELETE = route(async (_request: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const { doc, audit, access } = await loadVisibleDocument(user, id);
  if (!access.isAdmin && doc.uploaded_by !== user.id) {
    throw new HttpError(403, 'Only the person who uploaded it, or an admin, can remove this file.');
  }
  await query(`delete from ${SCHEMA}.documents where id = $1`, [doc.id]);
  await deleteBlobs([doc.blob_url]);
  await Promise.all([
    logActivity(doc.audit_id, user.id, 'document_deleted', {
      sectionId: doc.section_id,
      name: doc.name,
    }),
    markInProgress(audit.id, audit.sections, doc.section_id, { reopen: !access.isAdmin }),
  ]);
  return NextResponse.json({ ok: true });
});
