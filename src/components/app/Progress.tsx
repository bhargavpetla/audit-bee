'use client';

import { AssignmentStatus, Tally } from '@/lib/types';

/** One bar, split by verdict: blue provided, pink partial, red missing */
export function TallyBar({ tally, className = 'h-2' }: { tally: Tally; className?: string }) {
  const pct = (n: number) => (tally.total ? (n / tally.total) * 100 : 0);
  return (
    <div
      className={`${className} rounded-full bg-[rgba(20,20,60,0.07)] overflow-hidden flex`}
      role="img"
      aria-label={`${tally.provided} provided, ${tally.partial} partial, ${tally.missing} missing, ${tally.notChecked} not checked, of ${tally.total}`}
    >
      {tally.provided > 0 && <div className="bg-verdict-provided" style={{ width: `${pct(tally.provided)}%` }} />}
      {tally.partial > 0 && <div className="bg-pink" style={{ width: `${pct(tally.partial)}%` }} />}
      {tally.missing > 0 && <div className="bg-verdict-missing" style={{ width: `${pct(tally.missing)}%` }} />}
    </div>
  );
}

export function TallyLegend({ tally }: { tally: Tally }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-muted tabular">
      <span className="inline-flex items-center gap-1.5">
        <i className="w-2 h-2 rounded-full bg-verdict-provided" />
        {tally.provided} provided
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className="w-2 h-2 rounded-full bg-pink" />
        {tally.partial} partial
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className="w-2 h-2 rounded-full bg-verdict-missing" />
        {tally.missing} missing
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className="w-2 h-2 rounded-full bg-[rgba(20,20,60,0.15)]" />
        {tally.notChecked} not checked
      </span>
    </div>
  );
}

export function percentDone(t: Tally): number {
  return t.total ? Math.round(((t.total - t.notChecked) / t.total) * 100) : 0;
}

const STATUS_LABEL: Record<AssignmentStatus, string> = {
  assigned: 'Not started',
  in_progress: 'In progress',
  submitted: 'Submitted',
  approved: 'Approved',
  changes_requested: 'Changes asked',
};

const STATUS_STYLE: Record<AssignmentStatus, string> = {
  assigned: 'bg-[rgba(20,20,60,0.06)] text-muted',
  in_progress: 'bg-primary-50 text-primary',
  submitted: 'bg-ink text-white',
  approved: 'bg-primary text-white',
  changes_requested: 'bg-verdict-missing-soft text-verdict-missing',
};

export function StatusPill({ status }: { status: AssignmentStatus }) {
  return (
    <span
      className={`inline-flex items-center h-6 px-2.5 rounded-full text-[12px] font-semibold whitespace-nowrap ${STATUS_STYLE[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function statusLabel(status: AssignmentStatus) {
  return STATUS_LABEL[status];
}
