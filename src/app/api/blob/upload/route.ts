import { NextResponse } from 'next/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { requireUser } from '@/lib/server/auth';
import { HttpError, route } from '@/lib/server/http';
import {
  ALLOWED_TYPES,
  BLOB_ROOT,
  EVIDENCE_MAX_BYTES,
  GUIDE_MAX_BYTES,
} from '@/lib/server/blob';
import { getAccess, loadAudit, requireSection } from '@/lib/server/audits';

/**
 * Hands the browser a short-lived token to upload one file straight to Blob.
 * This keeps large PDFs clear of the 4.5 MB request limit on Vercel functions.
 * The token is only issued for a folder this person may write to; the file is
 * then registered (and its text read) by a separate, checked request.
 */
export const POST = route(async (request: Request) => {
  const body = (await request.json()) as HandleUploadBody;

  // Vercel calls back here when an upload completes; nothing to do for that
  if (body.type !== 'blob.generate-client-token') {
    return NextResponse.json({ ok: true });
  }

  const user = await requireUser();

  const result = await handleUpload({
    body,
    request,
    onBeforeGenerateToken: async (pathname, clientPayload) => {
      let payload: { kind?: string; auditId?: string; sectionId?: string } = {};
      try {
        payload = JSON.parse(clientPayload || '{}');
      } catch {
        throw new HttpError(400, 'Upload request was malformed.');
      }

      if (payload.kind === 'guide') {
        if (user.role !== 'admin') throw new HttpError(403, 'Only an admin can upload a program guide.');
        if (!pathname.startsWith(`${BLOB_ROOT}/guides/`)) throw new HttpError(400, 'Wrong upload folder.');
        return {
          allowedContentTypes: ALLOWED_TYPES,
          maximumSizeInBytes: GUIDE_MAX_BYTES,
          addRandomSuffix: true,
        };
      }

      if (payload.kind === 'evidence' && payload.auditId && payload.sectionId) {
        const audit = await loadAudit(payload.auditId);
        const access = await getAccess(user, audit);
        requireSection(access, audit.sections, payload.sectionId);
        if (!pathname.startsWith(`${BLOB_ROOT}/audits/${audit.id}/`)) {
          throw new HttpError(400, 'Wrong upload folder.');
        }
        return {
          allowedContentTypes: ALLOWED_TYPES,
          maximumSizeInBytes: EVIDENCE_MAX_BYTES,
          addRandomSuffix: true,
        };
      }

      throw new HttpError(400, 'Upload request was malformed.');
    },
  });

  return NextResponse.json(result);
});
