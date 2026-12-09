'use client';

import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useRouter } from 'next/navigation';
import { FileText, Upload } from 'lucide-react';
import Dialog from '@/components/app/Dialog';
import { api, uploadFile } from '@/lib/client/api';

export default function NewAuditDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<'idle' | 'uploading' | 'reading'>('idle');
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState('');

  const dropzone = useDropzone({
    onDrop: (files) => {
      setError('');
      if (files[0]) setFile(files[0]);
    },
    onDropRejected: () => setError('Upload the guide as a PDF or DOCX.'),
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    },
    multiple: false,
    disabled: step !== 'idle',
  });

  const create = async () => {
    if (!file) return;
    setError('');
    setStep('uploading');
    setPercent(0);
    try {
      const url = await uploadFile(file, { kind: 'guide' }, setPercent);
      setStep('reading');
      const { id } = await api<{ id: string }>('/api/audits', {
        method: 'POST',
        json: { url, fileName: file.name, name },
      });
      router.push(`/admin/audits/${id}?tab=assign`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work. Try again.');
      setStep('idle');
    }
  };

  const busy = step !== 'idle';

  return (
    <Dialog
      title="New audit"
      subtitle="Upload the program guide. Audit Bee splits it into sections and evidence items you can hand out."
      onClose={busy ? () => {} : onClose}
      width="max-w-lg"
    >
      <div className="grid gap-4">
        <label className="field">
          <span className="field-label">Audit name</span>
          <input
            className="field-input"
            placeholder="e.g. Northwind Cloud, MSP renewal 2027"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
          />
          <span className="field-hint">Leave blank to use the guide&apos;s own title.</span>
        </label>

        <div className="field">
          <span className="field-label">Program guide</span>
          <div
            {...dropzone.getRootProps()}
            className={`rounded-2xl p-6 text-center cursor-pointer transition-colors ${
              dropzone.isDragActive
                ? 'bg-primary-50 shadow-[inset_0_0_0_1.5px_#2424FF]'
                : 'bg-lavender-50 shadow-[inset_0_0_0_1px_rgba(20,20,60,0.15)] hover:shadow-[inset_0_0_0_1px_rgba(20,20,60,0.3)]'
            } ${busy ? 'cursor-default' : ''}`}
          >
            <input {...dropzone.getInputProps()} />
            {file ? (
              <div className="flex items-center gap-3 text-left">
                <span className="w-10 h-10 rounded-xl bg-primary-50 grid place-items-center shrink-0">
                  <FileText className="w-5 h-5 text-primary" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[14.5px] font-semibold text-ink truncate">{file.name}</span>
                  <span className="block text-[13px] text-muted">
                    {(file.size / 1024 / 1024).toFixed(1)} MB{!busy && ' · click to choose another'}
                  </span>
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Upload className="w-6 h-6 text-primary" />
                <p className="text-[14.5px] font-semibold text-ink">Drop the guide here, or click to choose</p>
                <p className="text-[13px] text-muted">PDF or DOCX, up to 40 MB</p>
              </div>
            )}
          </div>
        </div>

        {busy && (
          <div className="grid gap-2" aria-live="polite">
            <div className="h-1.5 rounded-full bg-[rgba(20,20,60,0.07)] overflow-hidden">
              <div
                className={`h-full bg-primary rounded-full transition-all ${step === 'reading' ? 'animate-progress' : ''}`}
                style={step === 'uploading' ? { width: `${Math.max(4, percent * 0.5)}%` } : undefined}
              />
            </div>
            <p className="text-[13px] text-muted">
              {step === 'uploading'
                ? `Uploading ${Math.round(percent)}%`
                : 'Reading the guide and finding its sections and evidence items. Large guides take a minute.'}
            </p>
          </div>
        )}

        {error && <p className="form-notice form-error">{error}</p>}

        <button className="btn btn-primary btn-block" onClick={create} disabled={!file || busy}>
          {busy ? 'Creating audit' : 'Create audit'}
        </button>
      </div>
    </Dialog>
  );
}
