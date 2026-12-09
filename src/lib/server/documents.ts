import 'server-only';
import { query, SCHEMA } from './db';
import { assertUuid, HttpError } from './http';
import { canSeeDocument, getAccess, loadAudit } from './audits';
import { SessionUser } from '@/lib/types';

/** Load a document and check this person may see it */
export async function loadVisibleDocument(user: SessionUser, id: string) {
  assertUuid(id, 'document');
  const rows = await query<{
    id: string;
    audit_id: string;
    section_id: string;
    name: string;
    type: string;
    blob_url: string;
    uploaded_by: string | null;
  }>(
    `select id, audit_id, section_id, name, type, blob_url, uploaded_by
       from ${SCHEMA}.documents where id = $1`,
    [id]
  );
  const doc = rows[0];
  if (!doc) throw new HttpError(404, 'That document no longer exists.');
  const audit = await loadAudit(doc.audit_id);
  const access = await getAccess(user, audit);
  if (!canSeeDocument(access, audit.sections, doc.section_id)) {
    throw new HttpError(404, 'That document no longer exists.');
  }
  return { doc, audit, access };
}
