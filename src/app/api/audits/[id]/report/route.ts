import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { HttpError, readJson, route } from '@/lib/server/http';
import { loadAudit, sectionsWithStatus } from '@/lib/server/audits';
import { buildFinalReport } from '@/lib/report-builder';
import { ReportMeta } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };

/** The Full Audit Final Report, built from the verdicts the whole team has recorded */
export const POST = route(async (request: Request, { params }: Params) => {
  await requireAdmin();
  const { id } = await params;
  const audit = await loadAudit(id);
  const { meta } = await readJson<{ meta: ReportMeta }>(request);
  if (!meta) throw new HttpError(400, 'Report details are missing.');

  const sections = await sectionsWithStatus(audit);
  const buffer = await buildFinalReport(sections, meta);
  const fileName = `${meta.partner || 'Partner'} - Full Audit Final Report.docx`;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${fileName.replace(/["\r\n]/g, '')}"`,
    },
  });
});
