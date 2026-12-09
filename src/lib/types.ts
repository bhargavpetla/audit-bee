export interface EvidenceItem {
  id: string;
  text: string;
  isRenewal: boolean;
  status: 'not-checked' | 'provided' | 'missing' | 'partial';
  aiNotes?: string;
  /** Accepted on the auditor's own observation during a live review, with no document supplied */
  attested?: boolean;
  /** Draft audit note recording what the auditor observed */
  auditorNote?: string;
}

export interface ProgramSection {
  id: string;
  title: string;
  description: string;
  evidenceItems: EvidenceItem[];
  children?: ProgramSection[];
}

export interface UploadedDocument {
  id: string;
  name: string;
  type: 'pdf' | 'docx' | 'txt';
  extractedText: string;
  uploadedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isStreaming?: boolean;
}

/**
 * Sentinel section id meaning "every section in the guide". Used by the section
 * picker, the context panel and the analysis runner.
 */
export const ALL_SECTIONS_ID = '__ALL__';

export interface ParsedGuide {
  title: string;
  rawText?: string;
  sections: ProgramSection[];
  totalEvidence?: number;
  textLength?: number;
}

// ---------------------------------------------------------------------------
// Team workspace: people, audits, assignments
// ---------------------------------------------------------------------------

export type Role = 'admin' | 'employee';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface TeamMember extends SessionUser {
  active: boolean;
  createdAt: string;
  lastSeenAt: string | null;
  assignmentCount: number;
}

export type AssignmentStatus =
  | 'assigned'
  | 'in_progress'
  | 'submitted'
  | 'approved'
  | 'changes_requested';

export interface Tally {
  total: number;
  provided: number;
  partial: number;
  missing: number;
  notChecked: number;
}

export interface Assignment {
  id: string;
  auditId: string;
  sectionId: string;
  sectionTitle: string;
  assigneeId: string;
  assigneeName: string;
  instructions: string;
  dueDate: string | null;
  status: AssignmentStatus;
  reviewNote: string;
  createdAt: string;
  updatedAt: string;
  tally: Tally;
  documentCount: number;
}

/** A stored evidence document, as the browser sees it (no full text) */
export interface DocumentInfo {
  id: string;
  name: string;
  type: 'pdf' | 'docx' | 'txt';
  size: number;
  sectionId: string;
  uploadedById: string | null;
  uploadedByName: string;
  uploadedAt: string;
  chars: number;
  preview: string;
}

export interface AuditSummary {
  id: string;
  name: string;
  guideTitle: string;
  guideFileName: string;
  createdAt: string;
  sectionCount: number;
  totalEvidence: number;
  tally: Tally;
  assignments: Assignment[];
  documentCount: number;
  unassignedSectionCount: number;
}

export interface AuditDetail {
  audit: {
    id: string;
    name: string;
    guideTitle: string;
    guideFileName: string;
    createdAt: string;
  };
  /** Admins get the whole tree; team members only the sections assigned to them */
  sections: ProgramSection[];
  assignments: Assignment[];
  documents: DocumentInfo[];
}

export interface StoredMessage extends ChatMessage {
  userId: string | null;
  userName: string | null;
  sectionId: string;
}

export interface ActivityEntry {
  id: string;
  userName: string;
  kind: string;
  text: string;
  createdAt: string;
}

export interface PersonProgress {
  userId: string;
  name: string;
  email: string;
  sectionIds: string[];
  tally: Tally;
  documentCount: number;
  analysisCount: number;
  lastActivityAt: string | null;
  statuses: Record<AssignmentStatus, number>;
}

export interface AuditOverview {
  audit: AuditDetail['audit'];
  tally: Tally;
  sectionCount: number;
  topLevel: {
    id: string;
    title: string;
    tally: Tally;
    owners: string[];
    unassignedItems: number;
  }[];
  assignments: Assignment[];
  people: PersonProgress[];
  unassignedItems: number;
  documentCount: number;
  activity: ActivityEntry[];
}

/** Cover fields of the Full Audit Final Report */
export interface ReportMeta {
  programName: string;
  partner: string;
  auditDate: string;
  gapReviewDate: string;
  criteriaVersion: string;
  preparedBy: string;
  submissionDate: string;
  language: string;
}
