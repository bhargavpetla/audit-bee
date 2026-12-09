'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CalendarClock, ClipboardList, FileText, MessageSquareWarning } from 'lucide-react';
import { useUser } from '@/components/app/UserContext';
import { StatusPill, TallyBar, percentDone } from '@/components/app/Progress';
import { api, formatDate, isOverdue } from '@/lib/client/api';
import { addTally, emptyTally } from '@/lib/sections';
import { Assignment, AuditSummary } from '@/lib/types';

export default function MyWork() {
  const user = useUser();
  const [audits, setAudits] = useState<AuditSummary[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api<{ audits: AuditSummary[] }>('/api/audits');
      setAudits(data.audits);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your work.');
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 30_000);
    return () => clearInterval(t);
  }, [load]);

  const all = (audits || []).flatMap((a) => a.assignments.map((x) => ({ audit: a, assignment: x })));
  const tally = all.reduce((t, { assignment }) => addTally(t, assignment.tally), emptyTally());
  const open = all.filter(({ assignment }) => !['submitted', 'approved'].includes(assignment.status));
  const sentBack = all.filter(({ assignment }) => assignment.status === 'changes_requested').length;

  return (
    <div className="container-hive py-8 sm:py-10">
      <div className="mb-8">
        <p className="eyebrow mb-2">My work</p>
        <h1 className="page-title">Hi {user.name.split(' ')[0]}</h1>
        <p className="mt-2 text-[15.5px] text-muted max-w-[72ch]">
          These are the sections assigned to you. Open one to upload evidence, check it against the guide,
          and submit it for review when it is ready.
        </p>
      </div>

      {error && <p className="form-notice form-error mb-6">{error}</p>}

      {audits === null ? (
        <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(min(100%,460px),1fr))]" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-[240px]" />
          ))}
        </div>
      ) : all.length === 0 ? (
        <div className="card p-10 text-center max-w-2xl mx-auto fade-up">
          <span className="w-14 h-14 rounded-full bg-primary-50 text-primary grid place-items-center mx-auto mb-4">
            <ClipboardList className="w-6 h-6" />
          </span>
          <h2 className="section-title">Nothing assigned yet</h2>
          <p className="text-[15px] text-muted mt-2">
            When your audit lead assigns you sections of a program guide, they appear here with what each one needs.
          </p>
        </div>
      ) : (
        <>
          <dl className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,170px),1fr))] mb-8">
            <Stat label="Sections" value={all.length} sub={`${open.length} still open`} />
            <Stat label="Evidence items" value={tally.total} />
            <Stat label="Checked" value={`${percentDone(tally)}%`} sub={`${tally.total - tally.notChecked} of ${tally.total}`} />
            <Stat label="Provided" value={tally.provided} tone="text-verdict-provided" />
            <Stat label="Still missing" value={tally.missing + tally.partial} tone="text-verdict-missing" sub="missing or partial" />
            {sentBack > 0 && <Stat label="Sent back" value={sentBack} tone="text-verdict-missing" sub="need changes" />}
          </dl>

          <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(min(100%,460px),1fr))]">
            {all.map(({ audit, assignment }) => (
              <AssignmentCard key={assignment.id} auditName={audit.name} assignment={assignment} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: number | string; sub?: string; tone?: string }) {
  return (
    <div className="card px-5 py-4">
      <dt className="text-[12.5px] text-muted">{label}</dt>
      <dd className={`text-[26px] font-extrabold tracking-[-0.03em] tabular ${tone || 'text-ink'}`}>{value}</dd>
      {sub && <dd className="text-[12.5px] text-muted">{sub}</dd>}
    </div>
  );
}

function AssignmentCard({ auditName, assignment: a }: { auditName: string; assignment: Assignment }) {
  const overdue = isOverdue(a.dueDate) && !['submitted', 'approved'].includes(a.status);
  return (
    <article className="card p-6 flex flex-col gap-4 fade-up min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="kicker truncate">{auditName}</p>
          <h2 className="text-[19px] font-bold tracking-[-0.02em] text-ink mt-1">
            <span className="text-muted tabular mr-2">{a.sectionId}</span>
            {a.sectionTitle}
          </h2>
        </div>
        <StatusPill status={a.status} />
      </div>

      {a.status === 'changes_requested' && a.reviewNote && (
        <div className="form-notice form-error flex gap-2.5">
          <MessageSquareWarning className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            <strong className="font-semibold">Sent back: </strong>
            {a.reviewNote}
          </span>
        </div>
      )}
      {a.instructions && (
        <p className="text-[14px] text-body leading-relaxed whitespace-pre-wrap bg-lavender-50 rounded-xl px-4 py-3">
          {a.instructions}
        </p>
      )}

      <div>
        <div className="flex items-center gap-3">
          <TallyBar tally={a.tally} className="h-2 flex-1" />
          <span className="text-[13px] font-semibold text-ink tabular">{percentDone(a.tally)}%</span>
        </div>
        <p className="text-[12.5px] text-muted tabular mt-1.5">
          {a.tally.provided} provided · {a.tally.partial} partial · {a.tally.missing} missing · {a.tally.notChecked} not checked
        </p>
      </div>

      <div className="mt-auto pt-4 border-t border-[rgba(20,20,60,0.09)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
          {a.dueDate && (
            <span className={`inline-flex items-center gap-1.5 ${overdue ? 'text-verdict-missing font-semibold' : 'text-muted'}`}>
              <CalendarClock className="w-4 h-4" />
              {overdue ? 'Overdue, was due' : 'Due'} {formatDate(a.dueDate)}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-muted">
            <FileText className="w-4 h-4" />
            {a.documentCount} file{a.documentCount === 1 ? '' : 's'}
          </span>
        </div>
        <Link href={`/audits/${a.auditId}?section=${encodeURIComponent(a.sectionId)}`} className="btn btn-sm btn-primary">
          {a.status === 'assigned' ? 'Start' : 'Open'}
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </article>
  );
}
