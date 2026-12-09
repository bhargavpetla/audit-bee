'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Activity, ArrowRight, Check, CornerUpLeft, FileText, ListChecks } from 'lucide-react';
import Dialog from '@/components/app/Dialog';
import { StatusPill, TallyBar, TallyLegend, percentDone } from '@/components/app/Progress';
import { api, formatDate, initials, isOverdue, timeAgo } from '@/lib/client/api';
import { Assignment, AuditOverview } from '@/lib/types';

export default function ProgressView({
  overview,
  onChanged,
  onAssign,
}: {
  overview: AuditOverview;
  onChanged: () => void;
  onAssign: () => void;
}) {
  const { tally } = overview;
  const [sendingBack, setSendingBack] = useState<Assignment | null>(null);
  const [error, setError] = useState('');

  const setStatus = async (a: Assignment, status: string, reviewNote?: string) => {
    setError('');
    try {
      await api(`/api/assignments/${a.id}`, { method: 'PATCH', json: { status, reviewNote } });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not save.');
    }
  };

  const stats = [
    { label: 'Evidence items', value: tally.total },
    { label: 'Checked', value: `${percentDone(tally)}%`, sub: `${tally.total - tally.notChecked} of ${tally.total}` },
    { label: 'Provided', value: tally.provided, tone: 'text-verdict-provided' },
    { label: 'Partial', value: tally.partial, tone: 'text-verdict-partial' },
    { label: 'Missing', value: tally.missing, tone: 'text-verdict-missing' },
    { label: 'Not assigned', value: overview.unassignedItems, sub: 'evidence items' },
    { label: 'Files uploaded', value: overview.documentCount },
  ];

  return (
    <div className="grid gap-6">
      <dl className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,170px),1fr))]">
        {stats.map((s) => (
          <div key={s.label} className="card px-5 py-4">
            <dt className="text-[12.5px] text-muted">{s.label}</dt>
            <dd className={`text-[26px] font-extrabold tracking-[-0.03em] tabular ${s.tone || 'text-ink'}`}>{s.value}</dd>
            {s.sub && <dd className="text-[12.5px] text-muted tabular">{s.sub}</dd>}
          </div>
        ))}
      </dl>

      <section className="card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="section-title">Whole audit</h2>
          <TallyLegend tally={tally} />
        </div>
        <TallyBar tally={tally} className="h-3" />
      </section>

      {error && <p className="form-notice form-error">{error}</p>}

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)] items-start">
        <div className="grid gap-6 min-w-0">
          {/* --- People --- */}
          <section className="card overflow-hidden">
            <header className="px-6 pt-5 pb-4">
              <h2 className="section-title">Team progress</h2>
              <p className="text-[13.5px] text-muted mt-1">What each person has checked in the sections they own.</p>
            </header>
            {overview.people.length === 0 ? (
              <Empty onAssign={onAssign} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[14px]">
                  <thead>
                    <tr className="text-left text-[12.5px] text-muted border-y border-[rgba(20,20,60,0.09)]">
                      <th className="font-semibold px-6 py-2.5">Person</th>
                      <th className="font-semibold px-3 py-2.5 min-w-[200px]">Checked</th>
                      <th className="font-semibold px-3 py-2.5 hidden md:table-cell">Provided</th>
                      <th className="font-semibold px-3 py-2.5 hidden lg:table-cell">Files</th>
                      <th className="font-semibold px-3 py-2.5 hidden lg:table-cell">Checks run</th>
                      <th className="font-semibold px-6 py-2.5 hidden md:table-cell">Last active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.people.map((p) => (
                      <tr key={p.userId} className="border-b border-[rgba(20,20,60,0.06)] last:border-0 align-top">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="avatar w-9 h-9 text-[12.5px]">{initials(p.name)}</span>
                            <div className="min-w-0">
                              <p className="font-semibold text-ink truncate">{p.name}</p>
                              <p className="text-[12.5px] text-muted truncate">
                                {p.sectionIds.length} section{p.sectionIds.length === 1 ? '' : 's'}: {p.sectionIds.join(', ')}
                              </p>
                              {(p.statuses.submitted > 0 || p.statuses.changes_requested > 0) && (
                                <p className="text-[12.5px] mt-0.5">
                                  {p.statuses.submitted > 0 && <span className="text-primary font-semibold">{p.statuses.submitted} submitted </span>}
                                  {p.statuses.changes_requested > 0 && <span className="text-verdict-missing font-semibold">{p.statuses.changes_requested} sent back</span>}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-3">
                            <TallyBar tally={p.tally} className="h-2 flex-1 min-w-[90px]" />
                            <span className="text-[13px] font-semibold text-ink tabular w-10 text-right">{percentDone(p.tally)}%</span>
                          </div>
                          <p className="text-[12.5px] text-muted tabular mt-1">
                            {p.tally.total - p.tally.notChecked} of {p.tally.total} items · {p.tally.missing} missing
                          </p>
                        </td>
                        <td className="px-3 py-3.5 hidden md:table-cell tabular text-ink">
                          {p.tally.provided}/{p.tally.total}
                        </td>
                        <td className="px-3 py-3.5 hidden lg:table-cell tabular text-ink">{p.documentCount}</td>
                        <td className="px-3 py-3.5 hidden lg:table-cell tabular text-ink">{p.analysisCount}</td>
                        <td className="px-6 py-3.5 hidden md:table-cell text-muted whitespace-nowrap">{timeAgo(p.lastActivityAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* --- Assignments --- */}
          <section className="card overflow-hidden">
            <header className="px-6 pt-5 pb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="section-title">Assigned sections</h2>
                <p className="text-[13.5px] text-muted mt-1">Review what has been submitted, or open a section to see the work.</p>
              </div>
              <button className="pill-btn" onClick={onAssign}>
                <ListChecks className="w-4 h-4" /> Assign more
              </button>
            </header>
            {overview.assignments.length === 0 ? (
              <Empty onAssign={onAssign} />
            ) : (
              <ul className="border-t border-[rgba(20,20,60,0.09)]">
                {overview.assignments.map((a) => (
                  <li key={a.id} className="px-6 py-4 border-b border-[rgba(20,20,60,0.06)] last:border-0 grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_320px] lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="chip !bg-[rgba(20,20,60,0.06)] !text-ink tabular">{a.sectionId}</span>
                        <StatusPill status={a.status} />
                        {a.dueDate && (
                          <span className={`text-[12.5px] ${isOverdue(a.dueDate) && a.status !== 'approved' ? 'text-verdict-missing font-semibold' : 'text-muted'}`}>
                            Due {formatDate(a.dueDate)}
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-ink mt-1.5 truncate">{a.sectionTitle}</p>
                      <p className="text-[13px] text-muted">
                        {a.assigneeName} · <FileText className="w-3.5 h-3.5 inline -mt-0.5" /> {a.documentCount} file{a.documentCount === 1 ? '' : 's'} · updated {timeAgo(a.updatedAt).toLowerCase()}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-3">
                        <TallyBar tally={a.tally} className="h-2 flex-1" />
                        <span className="text-[13px] font-semibold text-ink tabular w-10 text-right">{percentDone(a.tally)}%</span>
                      </div>
                      <p className="text-[12.5px] text-muted tabular mt-1">
                        {a.tally.provided} provided · {a.tally.partial} partial · {a.tally.missing} missing of {a.tally.total}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      {a.status === 'submitted' && (
                        <>
                          <button className="btn btn-sm btn-primary" onClick={() => setStatus(a, 'approved')}>
                            <Check className="w-4 h-4" /> Approve
                          </button>
                          <button className="pill-btn" onClick={() => setSendingBack(a)}>
                            <CornerUpLeft className="w-4 h-4" /> Send back
                          </button>
                        </>
                      )}
                      {a.status === 'approved' && (
                        <button className="pill-btn" onClick={() => setSendingBack(a)}>
                          <CornerUpLeft className="w-4 h-4" /> Reopen
                        </button>
                      )}
                      <Link href={`/audits/${a.auditId}?section=${encodeURIComponent(a.sectionId)}`} className="pill-btn">
                        Open <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* --- Chapters --- */}
          <section className="card overflow-hidden">
            <header className="px-6 pt-5 pb-4">
              <h2 className="section-title">By chapter</h2>
              <p className="text-[13.5px] text-muted mt-1">Coverage of each top-level section of the guide, and who owns it.</p>
            </header>
            <ul className="border-t border-[rgba(20,20,60,0.09)]">
              {overview.topLevel.map((t) => (
                <li key={t.id} className="px-6 py-3.5 border-b border-[rgba(20,20,60,0.06)] last:border-0 grid gap-2 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">
                      <span className="text-muted tabular mr-2">{t.id}</span>
                      {t.title}
                    </p>
                    <p className="text-[12.5px] text-muted truncate">
                      {t.owners.length ? t.owners.join(', ') : 'Nobody yet'}
                      {t.unassignedItems > 0 && (
                        <span className="text-verdict-partial font-semibold"> · {t.unassignedItems} items unassigned</span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <TallyBar tally={t.tally} className="h-2 flex-1" />
                    <span className="text-[13px] font-semibold text-ink tabular w-24 text-right">
                      {t.tally.total - t.tally.notChecked}/{t.tally.total}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* --- Activity --- */}
        <section className="card overflow-hidden 2xl:sticky 2xl:top-24">
          <header className="px-6 pt-5 pb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            <h2 className="section-title">Activity</h2>
            <span className="ml-auto text-[12px] text-muted">Updates every 15 s</span>
          </header>
          {overview.activity.length === 0 ? (
            <p className="px-6 pb-6 text-[14px] text-muted">Nothing yet. Activity appears here as your team works.</p>
          ) : (
            <ol className="px-6 pb-5 grid gap-3.5 max-h-[720px] overflow-y-auto">
              {overview.activity.map((e) => (
                <li key={e.id} className="flex gap-3 text-[13.5px]">
                  <span className="avatar w-7 h-7 text-[10.5px] mt-0.5">{initials(e.userName)}</span>
                  <div className="min-w-0">
                    <p className="text-body leading-snug">
                      <span className="font-semibold text-ink">{e.userName}</span> {e.text}
                    </p>
                    <p className="text-[12px] text-muted mt-0.5">{timeAgo(e.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {sendingBack && (
        <SendBackDialog
          assignment={sendingBack}
          onClose={() => setSendingBack(null)}
          onSend={async (note) => {
            await setStatus(sendingBack, 'changes_requested', note);
            setSendingBack(null);
          }}
        />
      )}
    </div>
  );
}

function Empty({ onAssign }: { onAssign: () => void }) {
  return (
    <div className="px-6 pb-6">
      <p className="text-[14px] text-muted mb-3">Nobody has any sections yet. Assign them and progress shows up here.</p>
      <button className="btn btn-sm btn-primary" onClick={onAssign}>
        <ListChecks className="w-4 h-4" /> Assign sections
      </button>
    </div>
  );
}

function SendBackDialog({
  assignment,
  onClose,
  onSend,
}: {
  assignment: Assignment;
  onClose: () => void;
  onSend: (note: string) => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      title={`Send ${assignment.sectionId} back`}
      subtitle={`${assignment.assigneeName} sees your note at the top of the section.`}
      onClose={onClose}
    >
      <div className="grid gap-4">
        <label className="field">
          <span className="field-label">What still needs doing</span>
          <textarea
            className="field-input"
            rows={4}
            value={note}
            placeholder="e.g. The SLA sample only covers business hours. Upload the 24/7 support schedule."
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button
          className="btn btn-primary btn-block"
          disabled={busy || !note.trim()}
          onClick={async () => {
            setBusy(true);
            await onSend(note.trim());
          }}
        >
          Send back
        </button>
      </div>
    </Dialog>
  );
}
