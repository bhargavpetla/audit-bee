'use client';

import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import Dialog from './app/Dialog';
import { ReportMeta, Tally } from '@/lib/types';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** "…Checklist v4.2" / "…version 2.2" → "4.2" */
function guessVersion(title: string): string {
  const match = title.match(/v(?:ersion)?\s*\.?\s*(\d+(?:\.\d+)*)/i);
  return match ? match[1] : '1.0';
}

interface Props {
  auditId: string;
  auditName: string;
  guideTitle: string;
  guideFileName: string;
  tally: Tally;
}

/** The Full Audit Final Report, built on the server from every recorded verdict */
export default function ReportDownload({
  auditId,
  auditName,
  guideTitle,
  guideFileName,
  tally,
}: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState<ReportMeta>({
    programName: '',
    partner: '',
    auditDate: today(),
    gapReviewDate: '',
    criteriaVersion: '',
    preparedBy: '',
    submissionDate: today(),
    language: 'English',
  });

  const assessed = tally.total - tally.notChecked;
  const openItems = tally.missing + tally.partial;

  const openDialog = () => {
    setError('');
    setMeta((m) => ({
      ...m,
      programName: m.programName || guideTitle,
      partner: m.partner || auditName,
      criteriaVersion: m.criteriaVersion || guessVersion(`${guideTitle} ${guideFileName}`),
    }));
    setOpen(true);
  };

  const download = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/audits/${auditId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meta }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Request failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${meta.partner || 'Partner'} - Full Audit Final Report.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build report');
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, key: keyof ReportMeta, placeholder = '', type = 'text') => (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        type={type}
        value={meta[key]}
        placeholder={placeholder}
        onChange={(e) => setMeta({ ...meta, [key]: e.target.value })}
        className="field-input is-sm"
      />
    </label>
  );

  return (
    <>
      <button
        onClick={openDialog}
        disabled={assessed === 0}
        title={
          assessed === 0
            ? 'Run an analysis first. The report is built from the checklist.'
            : `Download the final audit report (${openItems} open items)`
        }
        className="pill-btn"
      >
        <Download className="w-4 h-4" />
        Final report
      </button>

      {open && (
        <Dialog
          title="Full Audit Final Report"
          subtitle={`${assessed} assessed evidence items · ${openItems} open`}
          onClose={() => setOpen(false)}
        >
          <div className="grid gap-3">
            {field('Program name', 'programName')}
            {field('Partner', 'partner', 'Partner name')}
            {field('Prepared by', 'preparedBy', 'Auditor name')}
            <div className="grid grid-cols-2 gap-3">
              {field('Audit date', 'auditDate', '', 'date')}
              {field('Gap review meeting', 'gapReviewDate', '', 'date')}
              {field('Report submission', 'submissionDate', '', 'date')}
              {field('Criteria version', 'criteriaVersion', 'e.g. 4.2')}
            </div>
            {field('Working language', 'language')}
          </div>

          {error && <p className="form-notice form-error mt-4">{error}</p>}

          <button onClick={download} disabled={busy} className="btn btn-primary btn-block mt-5">
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Building the report
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Download .docx
              </>
            )}
          </button>
        </Dialog>
      )}
    </>
  );
}
