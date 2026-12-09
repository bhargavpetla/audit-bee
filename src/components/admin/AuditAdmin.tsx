'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, LayoutDashboard, ListChecks, MessagesSquare, Pencil, Trash2 } from 'lucide-react';
import ProgressView from './ProgressView';
import AssignView from './AssignView';
import Dialog from '@/components/app/Dialog';
import ReportDownload from '@/components/ReportDownload';
import { api, formatDate } from '@/lib/client/api';
import { AuditDetail, AuditOverview, TeamMember } from '@/lib/types';

type Tab = 'progress' | 'assign';

export default function AuditAdmin({ auditId, initialTab }: { auditId: string; initialTab: Tab }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [overview, setOverview] = useState<AuditOverview | null>(null);
  const [detail, setDetail] = useState<AuditDetail | null>(null);
  const [people, setPeople] = useState<TeamMember[]>([]);
  const [error, setError] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [o, d] = await Promise.all([
        api<AuditOverview>(`/api/audits/${auditId}/overview`),
        api<AuditDetail>(`/api/audits/${auditId}`),
      ]);
      setOverview(o);
      setDetail(d);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this audit.');
    }
  }, [auditId]);

  const loadPeople = useCallback(async () => {
    const data = await api<{ users: TeamMember[] }>('/api/users').catch(() => ({ users: [] }));
    setPeople(data.users.filter((u) => u.active));
  }, []);

  useEffect(() => {
    load();
    loadPeople();
    // The team works at the same time; keep the admin's view current
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 15_000);
    return () => clearInterval(t);
  }, [load, loadPeople]);

  const switchTab = (next: Tab) => {
    setTab(next);
    router.replace(`/admin/audits/${auditId}${next === 'assign' ? '?tab=assign' : ''}`, { scroll: false });
  };

  if (!overview || !detail) {
    return (
      <div className="container-hive py-8 sm:py-10">
        {error ? (
          <div className="card p-8 max-w-xl">
            <p className="form-notice form-error mb-4">{error}</p>
            <Link href="/admin" className="pill-btn">
              <ArrowLeft className="w-4 h-4" /> All audits
            </Link>
          </div>
        ) : (
          <div className="grid gap-5" aria-busy="true">
            <div className="skeleton h-24 max-w-3xl" />
            <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="skeleton h-24" />
              ))}
            </div>
            <div className="skeleton h-80" />
          </div>
        )}
      </div>
    );
  }

  const submitted = overview.assignments.filter((a) => a.status === 'submitted').length;

  return (
    <div className="container-hive py-8 sm:py-10">
      <Link href="/admin" className="text-btn text-[14px] mb-4">
        <ArrowLeft className="w-4 h-4" /> All audits
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <p className="kicker truncate">{overview.audit.guideTitle}</p>
          <h1 className="page-title mt-1 flex items-center gap-3">
            <span className="min-w-0 break-words">{overview.audit.name}</span>
            <button
              onClick={() => setRenaming(true)}
              className="w-9 h-9 rounded-full grid place-items-center text-muted hover:text-ink hover:bg-[rgba(20,20,60,0.06)] shrink-0"
              aria-label="Rename audit"
            >
              <Pencil className="w-4 h-4" />
            </button>
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            {overview.audit.guideFileName} · started {formatDate(overview.audit.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/audits/${auditId}`} className="pill-btn">
            <MessagesSquare className="w-4 h-4" />
            Open workspace
          </Link>
          <ReportDownload
            auditId={auditId}
            auditName={overview.audit.name}
            guideTitle={overview.audit.guideTitle}
            guideFileName={overview.audit.guideFileName}
            tally={overview.tally}
          />
          <button className="pill-btn is-danger" onClick={() => setDeleting(true)}>
            <Trash2 className="w-4 h-4 !text-[#C4284F]" />
            Delete
          </button>
        </div>
      </div>

      <div className="tabs mb-6" role="tablist">
        <button role="tab" aria-selected={tab === 'progress'} className={`tab ${tab === 'progress' ? 'is-active' : ''}`} onClick={() => switchTab('progress')}>
          <LayoutDashboard className="w-4 h-4" />
          Progress
          {submitted > 0 && (
            <span className="ml-1 min-w-5 h-5 px-1.5 rounded-full bg-primary text-white text-[11.5px] grid place-items-center tabular">
              {submitted}
            </span>
          )}
        </button>
        <button role="tab" aria-selected={tab === 'assign'} className={`tab ${tab === 'assign' ? 'is-active' : ''}`} onClick={() => switchTab('assign')}>
          <ListChecks className="w-4 h-4" />
          Assign sections
          {overview.unassignedItems > 0 && (
            <span className="ml-1 text-[12px] text-muted tabular">{overview.unassignedItems} items open</span>
          )}
        </button>
      </div>

      {error && <p className="form-notice form-error mb-4">{error}</p>}

      {tab === 'progress' ? (
        <ProgressView overview={overview} onChanged={load} onAssign={() => switchTab('assign')} />
      ) : (
        <AssignView
          auditId={auditId}
          sections={detail.sections}
          assignments={overview.assignments}
          people={people}
          onChanged={load}
        />
      )}

      {renaming && (
        <RenameDialog
          auditId={auditId}
          name={overview.audit.name}
          onClose={() => setRenaming(false)}
          onSaved={() => {
            setRenaming(false);
            load();
          }}
        />
      )}
      {deleting && (
        <Dialog
          title="Delete this audit?"
          subtitle="Its assignments, verdicts, conversations and uploaded evidence are removed for everyone. This cannot be undone."
          onClose={() => setDeleting(false)}
        >
          <div className="flex justify-end gap-2">
            <button className="pill-btn" onClick={() => setDeleting(false)}>
              Keep it
            </button>
            <button
              className="btn btn-sm btn-danger"
              onClick={async () => {
                try {
                  await api(`/api/audits/${auditId}`, { method: 'DELETE' });
                  router.push('/admin');
                } catch (err) {
                  setDeleting(false);
                  setError(err instanceof Error ? err.message : 'Could not delete the audit.');
                }
              }}
            >
              Delete audit
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function RenameDialog({
  auditId,
  name,
  onClose,
  onSaved,
}: {
  auditId: string;
  name: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState('');
  return (
    <Dialog title="Rename audit" onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api(`/api/audits/${auditId}`, { method: 'PATCH', json: { name: value } });
            onSaved();
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not rename it.');
          }
        }}
      >
        <input className="field-input" value={value} onChange={(e) => setValue(e.target.value)} />
        {error && <p className="form-notice form-error">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={!value.trim()}>
          Save name
        </button>
      </form>
    </Dialog>
  );
}
