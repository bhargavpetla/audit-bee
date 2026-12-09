import { NextResponse } from 'next/server';
import { query, SCHEMA } from '@/lib/server/db';
import { requireUser } from '@/lib/server/auth';
import { route } from '@/lib/server/http';
import { getAccess, loadAudit, requireSection } from '@/lib/server/audits';
import { StoredMessage } from '@/lib/types';

type Params = { params: Promise<{ id: string }> };

/**
 * One section's conversation. Threads are shared: the admin sees what the
 * assignee asked and found, and anyone picking the section up later can too.
 */
export const GET = route(async (request: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const audit = await loadAudit(id);
  const access = await getAccess(user, audit);
  const thread = new URL(request.url).searchParams.get('thread') || '';
  requireSection(access, audit.sections, thread);

  const rows = await query<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    created_at: string;
    user_id: string | null;
    name: string | null;
    section_id: string;
  }>(
    `select m.id, m.role, m.content, m.created_at, m.user_id, u.name, m.section_id
       from ${SCHEMA}.messages m
       left join ${SCHEMA}.users u on u.id = m.user_id
      where m.audit_id = $1 and m.thread = $2 and m.visible
      order by m.created_at, m.id
      limit 400`,
    [audit.id, thread]
  );

  const messages: StoredMessage[] = rows.map((r) => ({
    id: r.id,
    role: r.role,
    content: r.content,
    timestamp: new Date(r.created_at).toISOString(),
    userId: r.user_id,
    userName: r.name,
    sectionId: r.section_id,
  }));
  return NextResponse.json({ messages });
});
