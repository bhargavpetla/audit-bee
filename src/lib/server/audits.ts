import 'server-only';
import { query, SCHEMA } from './db';
import { HttpError, assertUuid } from './http';
import {
  ALL_SECTIONS_ID,
  ActivityEntry,
  Assignment,
  AssignmentStatus,
  AuditOverview,
  AuditSummary,
  DocumentInfo,
  EvidenceItem,
  PersonProgress,
  ProgramSection,
  SessionUser,
  Tally,
} from '@/lib/types';
import {
  addTally,
  collectItems,
  countSections,
  emptyTally,
  findSection,
  isWithin,
  normalizeItemId,
  pathTo,
  scopeRoots,
  tallyItems,
} from '@/lib/sections';

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

export interface AuditRow {
  id: string;
  name: string;
  guide_title: string;
  guide_file_name: string;
  guide_blob_url: string | null;
  raw_text?: string;
  sections: ProgramSection[];
  total_evidence: number;
  created_at: string;
}

export async function loadAudit(
  auditId: string,
  opts: { withRawText?: boolean } = {}
): Promise<AuditRow> {
  assertUuid(auditId, 'audit');
  const cols = `id, name, guide_title, guide_file_name, guide_blob_url, sections, total_evidence, created_at${
    opts.withRawText ? ', raw_text' : ''
  }`;
  const rows = await query<AuditRow>(
    `select ${cols} from ${SCHEMA}.audits where id = $1`,
    [auditId]
  );
  if (!rows[0]) throw new HttpError(404, 'That audit does not exist.');
  return rows[0];
}

interface StatusRow {
  item_id: string;
  status: EvidenceItem['status'];
  ai_notes: string | null;
  attested: boolean;
  auditor_note: string | null;
}

/** The guide's sections with every evidence item's stored verdict applied */
export async function sectionsWithStatus(
  audit: AuditRow
): Promise<ProgramSection[]> {
  const rows = await query<StatusRow>(
    `select item_id, status, ai_notes, attested, auditor_note
       from ${SCHEMA}.item_status where audit_id = $1`,
    [audit.id]
  );
  const byId = new Map(rows.map((r) => [r.item_id, r]));
  const apply = (list: ProgramSection[]): ProgramSection[] =>
    list.map((s) => ({
      ...s,
      evidenceItems: s.evidenceItems.map((item) => {
        const r = byId.get(item.id);
        if (!r) return { ...item, status: 'not-checked' as const };
        return {
          ...item,
          status: r.status,
          aiNotes: r.ai_notes || undefined,
          attested: r.attested || undefined,
          auditorNote: r.auditor_note || undefined,
        };
      }),
      children: s.children ? apply(s.children) : undefined,
    }));
  return apply(audit.sections);
}

// ---------------------------------------------------------------------------
// Access: admins see everything, team members only their assigned subtrees
// ---------------------------------------------------------------------------

export interface Access {
  user: SessionUser;
  isAdmin: boolean;
  /** Section ids assigned to this person; null means unrestricted (admin) */
  roots: string[] | null;
}

export async function getAccess(
  user: SessionUser,
  audit: AuditRow
): Promise<Access> {
  if (user.role === 'admin') return { user, isAdmin: true, roots: null };
  const rows = await query<{ section_id: string }>(
    `select section_id from ${SCHEMA}.assignments
      where audit_id = $1 and assignee_id = $2`,
    [audit.id, user.id]
  );
  // An audit with nothing assigned to you is not yours to know about
  if (rows.length === 0) throw new HttpError(404, 'That audit does not exist.');
  return { user, isAdmin: false, roots: rows.map((r) => r.section_id) };
}

export function canAccessSection(
  access: Access,
  sections: ProgramSection[],
  sectionId: string
): boolean {
  if (access.isAdmin) {
    return sectionId === ALL_SECTIONS_ID || !!findSection(sections, sectionId);
  }
  if (sectionId === ALL_SECTIONS_ID) return false;
  return access.roots!.some((root) => isWithin(sections, root, sectionId));
}

export function requireSection(
  access: Access,
  sections: ProgramSection[],
  sectionId: string
) {
  if (!canAccessSection(access, sections, sectionId)) {
    throw new HttpError(403, 'That section is not assigned to you.');
  }
}

/** What this person may see of the guide, in guide order */
export function visibleSections(
  access: Access,
  sections: ProgramSection[]
): ProgramSection[] {
  if (access.isAdmin) return sections;
  const roots = new Set(access.roots);
  const out: ProgramSection[] = [];
  const walk = (list: ProgramSection[]) => {
    for (const s of list) {
      if (roots.has(s.id)) out.push(s);
      else if (s.children) walk(s.children);
    }
  };
  walk(sections);
  return out;
}

/**
 * Is a document filed under `docSection` part of the evidence for `scope`?
 * Yes when it was filed against the whole audit, the scope itself, anything
 * above it (shared context) or anything inside it.
 */
export function documentApplies(
  sections: ProgramSection[],
  docSection: string,
  scope: string
): boolean {
  if (scope === ALL_SECTIONS_ID || docSection === ALL_SECTIONS_ID) return true;
  return (
    pathTo(sections, scope).includes(docSection) ||
    pathTo(sections, docSection).includes(scope)
  );
}

export function canSeeDocument(
  access: Access,
  sections: ProgramSection[],
  docSection: string
): boolean {
  if (access.isAdmin) return true;
  return access.roots!.some((root) => documentApplies(sections, docSection, root));
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

interface DocRow {
  id: string;
  name: string;
  type: DocumentInfo['type'];
  size: number;
  section_id: string;
  uploaded_by: string | null;
  uploader: string | null;
  uploaded_at: string;
  chars: number;
  preview: string;
  extracted_text?: string;
}

export async function loadDocuments(
  auditId: string,
  opts: { withText?: boolean } = {}
): Promise<DocRow[]> {
  return query<DocRow>(
    `select d.id, d.name, d.type, d.size, d.section_id, d.uploaded_by,
            u.name as uploader, d.uploaded_at,
            length(d.extracted_text) as chars,
            left(d.extracted_text, 500) as preview
            ${opts.withText ? ', d.extracted_text' : ''}
       from ${SCHEMA}.documents d
       left join ${SCHEMA}.users u on u.id = d.uploaded_by
      where d.audit_id = $1
      order by d.uploaded_at`,
    [auditId]
  );
}

export function toDocumentInfo(d: DocRow): DocumentInfo {
  return {
    id: d.id,
    name: d.name,
    type: d.type,
    size: d.size,
    sectionId: d.section_id,
    uploadedById: d.uploaded_by,
    uploadedByName: d.uploader || 'Former member',
    uploadedAt: new Date(d.uploaded_at).toISOString(),
    chars: Number(d.chars) || 0,
    preview: d.preview || '',
  };
}

// ---------------------------------------------------------------------------
// Assignments
// ---------------------------------------------------------------------------

interface AssignmentRow {
  id: string;
  audit_id: string;
  section_id: string;
  assignee_id: string;
  assignee_name: string;
  instructions: string;
  due_date: string | null;
  status: AssignmentStatus;
  review_note: string;
  created_at: string;
  updated_at: string;
}

export async function loadAssignments(
  auditId: string,
  sections: ProgramSection[],
  documents: { section_id: string }[],
  onlyFor?: string
): Promise<Assignment[]> {
  const rows = await query<AssignmentRow>(
    `select a.id, a.audit_id, a.section_id, a.assignee_id, u.name as assignee_name,
            a.instructions, to_char(a.due_date, 'YYYY-MM-DD') as due_date,
            a.status, a.review_note, a.created_at, a.updated_at
       from ${SCHEMA}.assignments a
       join ${SCHEMA}.users u on u.id = a.assignee_id
      where a.audit_id = $1 ${onlyFor ? 'and a.assignee_id = $2' : ''}`,
    onlyFor ? [auditId, onlyFor] : [auditId]
  );
  return rows
    .map((r) => toAssignment(r, sections, documents))
    .sort((a, b) => guideOrder(sections, a.sectionId) - guideOrder(sections, b.sectionId));
}

function toAssignment(
  r: AssignmentRow,
  sections: ProgramSection[],
  documents: { section_id: string }[]
): Assignment {
  const section = findSection(sections, r.section_id);
  return {
    id: r.id,
    auditId: r.audit_id,
    sectionId: r.section_id,
    sectionTitle: section?.title || 'Section no longer in the guide',
    assigneeId: r.assignee_id,
    assigneeName: r.assignee_name,
    instructions: r.instructions,
    dueDate: r.due_date,
    status: r.status,
    reviewNote: r.review_note,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
    tally: section ? tallyItems(collectItems([section])) : emptyTally(),
    documentCount: documents.filter((d) => isWithin(sections, r.section_id, d.section_id))
      .length,
  };
}

function guideOrder(sections: ProgramSection[], id: string): number {
  let i = 0;
  let found = -1;
  const walk = (list: ProgramSection[]) => {
    for (const s of list) {
      if (s.id === id) found = i;
      i++;
      if (s.children) walk(s.children);
    }
  };
  walk(sections);
  return found === -1 ? Number.MAX_SAFE_INTEGER : found;
}

/**
 * Work on a section moves its assignment along: a fresh or sent-back
 * assignment becomes "in progress" as soon as someone starts on it.
 */
export async function markInProgress(
  auditId: string,
  sections: ProgramSection[],
  sectionId: string,
  /** A team member changed the evidence or verdicts: a submitted or approved
   *  section goes back to "in progress", so the admin reviews it again. */
  { reopen = false }: { reopen?: boolean } = {}
) {
  if (sectionId === ALL_SECTIONS_ID) return;
  const path = pathTo(sections, sectionId);
  if (path.length === 0) return;
  const from = reopen
    ? ['assigned', 'changes_requested', 'submitted', 'approved']
    : ['assigned', 'changes_requested'];
  await query(
    `update ${SCHEMA}.assignments
        set status = 'in_progress', updated_at = now()
      where audit_id = $1 and section_id = any($2::text[])
        and status = any($3::text[])`,
    [auditId, path, from]
  );
}

// ---------------------------------------------------------------------------
// Verdicts from the model
// ---------------------------------------------------------------------------

export interface ChecklistUpdate {
  id: string;
  status: string;
  notes?: string;
  attested?: boolean;
  note?: string;
}

const VERDICTS = new Set(['provided', 'missing', 'partial']);

/**
 * Store the verdicts from one analysis. Only items inside the analysed scope
 * can change, so a run on one person's section can never touch another's.
 */
export async function applyChecklist(
  auditId: string,
  sections: ProgramSection[],
  scopeId: string,
  updates: ChecklistUpdate[],
  userId: string
): Promise<Tally> {
  const items = collectItems(scopeRoots(sections, scopeId));
  const exact = new Map(items.map((i) => [i.id, i.id]));
  const spaced = new Map(items.map((i) => [i.id.replace(/\s+/g, '').toLowerCase(), i.id]));
  const loose = new Map(items.map((i) => [normalizeItemId(i.id), i.id]));

  const valid = updates.filter(
    (u) => u && typeof u.id === 'string' && VERDICTS.has(u.status)
  );
  const chosen = new Map<string, ChecklistUpdate>();
  for (const u of valid) {
    const itemId =
      exact.get(u.id) ||
      spaced.get(u.id.replace(/\s+/g, '').toLowerCase()) ||
      loose.get(normalizeItemId(u.id));
    if (itemId) chosen.set(itemId, u);
  }

  // If no IDs matched at all, the model renumbered them; fall back to order,
  // but only inside this scope and only when the counts line up
  if (chosen.size === 0 && valid.length > 0 && valid.length <= items.length) {
    valid.forEach((u, i) => chosen.set(items[i].id, u));
  }

  const tally = emptyTally();
  if (chosen.size === 0) return tally;

  const ids: string[] = [];
  const statuses: string[] = [];
  const notes: string[] = [];
  const attested: boolean[] = [];
  const auditorNotes: string[] = [];
  for (const [itemId, u] of chosen) {
    ids.push(itemId);
    statuses.push(u.status);
    notes.push(String(u.notes || '').slice(0, 2000));
    attested.push(u.attested === true);
    auditorNotes.push(u.attested === true ? String(u.note || '').slice(0, 8000) : '');
    tally.total++;
    if (u.status === 'provided') tally.provided++;
    else if (u.status === 'partial') tally.partial++;
    else tally.missing++;
  }

  await query(
    `insert into ${SCHEMA}.item_status
            (audit_id, item_id, status, ai_notes, attested, auditor_note, updated_by, updated_at)
     select $1::uuid, t.item_id, t.status, nullif(t.ai_notes, ''), t.attested,
            nullif(t.auditor_note, ''), $2::uuid, now()
       from unnest($3::text[], $4::text[], $5::text[], $6::boolean[], $7::text[])
            as t(item_id, status, ai_notes, attested, auditor_note)
     on conflict (audit_id, item_id) do update set
       status = excluded.status,
       ai_notes = coalesce(excluded.ai_notes, ${SCHEMA}.item_status.ai_notes),
       attested = ${SCHEMA}.item_status.attested or excluded.attested,
       auditor_note = coalesce(excluded.auditor_note, ${SCHEMA}.item_status.auditor_note),
       updated_by = excluded.updated_by,
       updated_at = now()`,
    [auditId, userId, ids, statuses, notes, attested, auditorNotes]
  );
  return tally;
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

export async function logActivity(
  auditId: string | null,
  userId: string,
  kind: string,
  detail: Record<string, unknown> = {}
) {
  await query(
    `insert into ${SCHEMA}.activity (audit_id, user_id, kind, detail) values ($1, $2, $3, $4::jsonb)`,
    [auditId, userId, kind, JSON.stringify(detail)]
  ).catch((err) => console.error('[Audit Bee] activity log failed', err));
}

function describe(kind: string, d: Record<string, string | number>): string {
  const s = d.sectionId ? `section ${d.sectionId}` : 'the audit';
  switch (kind) {
    case 'audit_created':
      return `created the audit from ${d.fileName}`;
    case 'assigned':
      return `assigned ${s} to ${d.assignee}`;
    case 'reassigned':
      return `moved ${s} to ${d.assignee}`;
    case 'unassigned':
      return `took ${s} off ${d.assignee}`;
    case 'document_uploaded':
      return `uploaded ${d.name} to ${s}`;
    case 'document_deleted':
      return `removed ${d.name} from ${s}`;
    case 'analysis':
      return d.total
        ? `checked ${s}: ${d.provided} provided, ${d.partial} partial, ${d.missing} missing`
        : `asked about ${s}`;
    case 'submitted':
      return `submitted ${s} for review`;
    case 'approved':
      return `approved ${s}`;
    case 'changes_requested':
      return `sent ${s} back for changes`;
    default:
      return kind.replace(/_/g, ' ');
  }
}

async function loadActivity(auditId: string, limit = 40): Promise<ActivityEntry[]> {
  const rows = await query<{
    id: string;
    name: string | null;
    kind: string;
    detail: Record<string, string | number>;
    created_at: string;
  }>(
    `select a.id::text, u.name, a.kind, a.detail, a.created_at
       from ${SCHEMA}.activity a
       left join ${SCHEMA}.users u on u.id = a.user_id
      where a.audit_id = $1
      order by a.created_at desc
      limit $2`,
    [auditId, limit]
  );
  return rows.map((r) => ({
    id: r.id,
    userName: r.name || 'Someone',
    kind: r.kind,
    text: describe(r.kind, r.detail || {}),
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

// ---------------------------------------------------------------------------
// Summaries for the admin and for team members
// ---------------------------------------------------------------------------

export async function auditSummaries(user: SessionUser): Promise<AuditSummary[]> {
  const audits = await query<AuditRow>(
    user.role === 'admin'
      ? `select id, name, guide_title, guide_file_name, sections, total_evidence, created_at
           from ${SCHEMA}.audits order by created_at desc`
      : `select id, name, guide_title, guide_file_name, sections, total_evidence, created_at
           from ${SCHEMA}.audits a
          where exists (select 1 from ${SCHEMA}.assignments x
                         where x.audit_id = a.id and x.assignee_id = $1)
          order by created_at desc`,
    user.role === 'admin' ? [] : [user.id]
  );

  return Promise.all(
    audits.map(async (audit) => {
      const [sections, documents] = await Promise.all([
        sectionsWithStatus(audit),
        query<{ section_id: string; uploaded_by: string | null }>(
          `select section_id, uploaded_by from ${SCHEMA}.documents where audit_id = $1`,
          [audit.id]
        ),
      ]);
      const assignments = await loadAssignments(
        audit.id,
        sections,
        documents,
        user.role === 'admin' ? undefined : user.id
      );
      const tally =
        user.role === 'admin'
          ? tallyItems(collectItems(sections))
          : assignments.reduce((t, a) => addTally(t, a.tally), emptyTally());

      return {
        id: audit.id,
        name: audit.name,
        guideTitle: audit.guide_title,
        guideFileName: audit.guide_file_name,
        createdAt: new Date(audit.created_at).toISOString(),
        sectionCount: countSections(audit.sections),
        totalEvidence: audit.total_evidence,
        tally,
        assignments,
        documentCount: documents.length,
        unassignedSectionCount: audit.sections.filter(
          (top) => !assignments.some((a) => isWithin(sections, top.id, a.sectionId))
        ).length,
      };
    })
  );
}

export async function auditOverview(audit: AuditRow): Promise<AuditOverview> {
  const sections = await sectionsWithStatus(audit);
  const documents = await query<{ section_id: string; uploaded_by: string | null }>(
    `select section_id, uploaded_by from ${SCHEMA}.documents where audit_id = $1`,
    [audit.id]
  );
  const [assignments, activity, stats] = await Promise.all([
    loadAssignments(audit.id, sections, documents),
    loadActivity(audit.id),
    query<{ user_id: string; analyses: number; last_at: string }>(
      `select user_id, count(*) filter (where kind = 'analysis')::int as analyses,
              max(created_at) as last_at
         from ${SCHEMA}.activity where audit_id = $1 and user_id is not null
        group by user_id`,
      [audit.id]
    ),
  ]);

  const assignedRoots = assignments.map((a) => a.sectionId);
  const isAssigned = (sectionId: string) =>
    assignedRoots.some((root) => isWithin(sections, root, sectionId));

  const unassignedIn = (list: ProgramSection[]): number => {
    let n = 0;
    const walk = (l: ProgramSection[]) => {
      for (const s of l) {
        if (isAssigned(s.id)) continue;
        n += s.evidenceItems.length;
        if (s.children) walk(s.children);
      }
    };
    walk(list);
    return n;
  };

  const people = new Map<string, PersonProgress>();
  const userRows = await query<{ id: string; name: string; email: string }>(
    `select id, name, email from ${SCHEMA}.users
      where id = any($1::uuid[])`,
    [[...new Set(assignments.map((a) => a.assigneeId))]]
  );
  for (const u of userRows) {
    const stat = stats.find((s) => s.user_id === u.id);
    people.set(u.id, {
      userId: u.id,
      name: u.name,
      email: u.email,
      sectionIds: [],
      tally: emptyTally(),
      documentCount: documents.filter((d) => d.uploaded_by === u.id).length,
      analysisCount: stat?.analyses || 0,
      lastActivityAt: stat?.last_at ? new Date(stat.last_at).toISOString() : null,
      statuses: {
        assigned: 0,
        in_progress: 0,
        submitted: 0,
        approved: 0,
        changes_requested: 0,
      },
    });
  }
  for (const a of assignments) {
    const p = people.get(a.assigneeId);
    if (!p) continue;
    p.sectionIds.push(a.sectionId);
    p.tally = addTally(p.tally, a.tally);
    p.statuses[a.status]++;
  }

  return {
    audit: {
      id: audit.id,
      name: audit.name,
      guideTitle: audit.guide_title,
      guideFileName: audit.guide_file_name,
      createdAt: new Date(audit.created_at).toISOString(),
    },
    tally: tallyItems(collectItems(sections)),
    sectionCount: countSections(sections),
    topLevel: sections.map((top) => ({
      id: top.id,
      title: top.title,
      tally: tallyItems(collectItems([top])),
      owners: [
        ...new Set(
          assignments
            .filter(
              (a) =>
                isWithin(sections, top.id, a.sectionId) ||
                isWithin(sections, a.sectionId, top.id)
            )
            .map((a) => a.assigneeName)
        ),
      ],
      unassignedItems: unassignedIn([top]),
    })),
    assignments,
    people: [...people.values()].sort((a, b) => a.name.localeCompare(b.name)),
    unassignedItems: unassignedIn(sections),
    documentCount: documents.length,
    activity,
  };
}
