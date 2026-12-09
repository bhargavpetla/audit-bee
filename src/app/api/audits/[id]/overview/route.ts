import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { route } from '@/lib/server/http';
import { auditOverview, loadAudit } from '@/lib/server/audits';

type Params = { params: Promise<{ id: string }> };

/** The admin's whole-audit view: progress by section and by person, and recent activity */
export const GET = route(async (_request: Request, { params }: Params) => {
  await requireAdmin();
  const { id } = await params;
  return NextResponse.json(await auditOverview(await loadAudit(id)));
});
