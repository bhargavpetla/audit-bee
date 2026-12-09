'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BookOpen, FileText, Plus, Users } from 'lucide-react';
import NewAuditDialog from './NewAuditDialog';
import { TallyBar, TallyLegend, percentDone } from '@/components/app/Progress';
import { api, formatDate, initials } from '@/lib/client/api';
import { AuditSummary } from '@/lib/types';

export default function AdminHome() {
  const [audits, setAudits] = useState<AuditSummary[] | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ audits: AuditSummary[] }>('/api/audits');
      setAudits(data.audits);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load audits.');
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="container-hive py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="eyebrow mb-2">Admin</p>
          <h1 className="page-title">Audits</h1>
          <p className="mt-2 text-[15.5px] text-muted max-w-[70ch]">
            Upload a program guide, hand its sections to your team, and watch the evidence come in.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <Plus className="w-4 h-4" />
          New audit
        </button>
      </div>

      {error && <p className="form-notice form-error mb-6">{error}</p>}

      {audits === null ? (
        <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(min(100%,420px),1fr))]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-[230px]" />
          ))}
        </div>
      ) : audits.length === 0 ? (
        <div className="card p-10 text-center max-w-2xl mx-auto fade-up">
          <span className="w-14 h-14 rounded-full bg-primary-50 text-primary grid place-items-center mx-auto mb-4">
            <BookOpen className="w-6 h-6" />
          </span>
          <h2 className="section-title">Start your first audit</h2>
          <p className="text-[15px] text-muted mt-2 mb-6">
            Upload the program guide. Audit Bee splits it into sections and evidence items, then you
            choose who gathers what.
          </p>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus className="w-4 h-4" />
            New audit
          </button>
        </div>
      ) : (
        <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(min(100%,420px),1fr))]">
          {audits.map((a) => (
            <AuditCard key={a.id} audit={a} />
          ))}
        </div>
      )}

      {creating && <NewAuditDialog onClose={() => setCreating(false)} />}
    </div>
  );
}

function AuditCard({ audit }: { audit: AuditSummary }) {
  const people = [...new Map(audit.assignments.map((a) => [a.assigneeId, a.assigneeName])).entries()];
  const submitted = audit.assignments.filter((a) => a.status === 'submitted').length;

  return (
    <article className="card p-6 flex flex-col gap-4 fade-up min-w-0">
      <div className="min-w-0">
        <p className="kicker truncate">{audit.guideTitle}</p>
        <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink mt-1 truncate">
          <Link href={`/admin/audits/${audit.id}`} className="hover:text-primary">
            {audit.name}
          </Link>
        </h2>
        <p className="text-[13px] text-muted mt-1">Started {formatDate(audit.createdAt)}</p>
      </div>

      <div>
        <div className="flex items-baseline justify-between mb-2">
          <span className="text-[13.5px] font-semibold text-ink">Evidence checked</span>
          <span className="text-[22px] font-extrabold tracking-[-0.03em] text-ink tabular">
            {percentDone(audit.tally)}%
          </span>
        </div>
        <TallyBar tally={audit.tally} />
        <div className="mt-2">
          <TallyLegend tally={audit.tally} />
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-3 text-[13px]">
        <div>
          <dt className="text-muted">Items</dt>
          <dd className="text-[17px] font-bold text-ink tabular">{audit.totalEvidence}</dd>
        </div>
        <div>
          <dt className="text-muted">Assigned</dt>
          <dd className="text-[17px] font-bold text-ink tabular">{audit.assignments.length}</dd>
        </div>
        <div>
          <dt className="text-muted inline-flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" /> Files
          </dt>
          <dd className="text-[17px] font-bold text-ink tabular">{audit.documentCount}</dd>
        </div>
      </dl>

      <div className="mt-auto pt-4 border-t border-[rgba(20,20,60,0.09)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {people.length === 0 ? (
            <span className="text-[13px] text-muted inline-flex items-center gap-1.5">
              <Users className="w-4 h-4" /> Nobody assigned yet
            </span>
          ) : (
            <>
              <div className="flex -space-x-2">
                {people.slice(0, 4).map(([id, name]) => (
                  <span key={id} title={name} className="avatar w-7 h-7 text-[11px] ring-2 ring-white">
                    {initials(name)}
                  </span>
                ))}
              </div>
              {submitted > 0 && (
                <span className="text-[12.5px] font-semibold text-primary whitespace-nowrap">
                  {submitted} to review
                </span>
              )}
            </>
          )}
        </div>
        <Link href={`/admin/audits/${audit.id}`} className="pill-btn">
          Open
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </article>
  );
}
