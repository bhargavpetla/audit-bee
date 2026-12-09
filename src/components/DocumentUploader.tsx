'use client';

import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { ExternalLink, FileText, Loader2, Upload, X } from 'lucide-react';
import { useAudit } from '@/context/AuditContext';
import { api, uploadFile } from '@/lib/client/api';
import { ALL_SECTIONS_ID, DocumentInfo } from '@/lib/types';

interface Pending {
  key: string;
  name: string;
  percent: number;
  phase: 'uploading' | 'reading';
}

export default function DocumentUploader() {
  const { auditId, user, isAdmin, selectedSection, scopedDocuments, addDocument, removeDocument, isStreaming } =
    useAudit();
  const [pending, setPending] = useState<Pending[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  const onDrop = useCallback(
    async (files: File[]) => {
      setErrors([]);
      const sectionId = selectedSection;
      await Promise.all(
        files.map(async (file) => {
          const key = `${file.name}-${file.size}-${Math.random()}`;
          const set = (p: Partial<Pending>) =>
            setPending((prev) => prev.map((x) => (x.key === key ? { ...x, ...p } : x)));
          setPending((prev) => [...prev, { key, name: file.name, percent: 0, phase: 'uploading' }]);
          try {
            const url = await uploadFile(file, { kind: 'evidence', auditId, sectionId }, (percent) =>
              set({ percent })
            );
            set({ phase: 'reading' });
            const doc = await api<DocumentInfo>(`/api/audits/${auditId}/documents`, {
              method: 'POST',
              json: { url, name: file.name, size: file.size, sectionId },
            });
            addDocument(doc);
          } catch (err) {
            setErrors((prev) => [...prev, `${file.name}: ${err instanceof Error ? err.message : 'upload failed'}`]);
          } finally {
            setPending((prev) => prev.filter((x) => x.key !== key));
          }
        })
      );
    },
    [auditId, selectedSection, addDocument]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected: (rejections) =>
      setErrors(rejections.map((r) => `${r.file.name}: upload PDF, DOCX or TXT files up to 40 MB`)),
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt'],
    },
    maxSize: 40 * 1024 * 1024,
    multiple: true,
    disabled: !selectedSection,
  });

  const forWhole = selectedSection === ALL_SECTIONS_ID;

  return (
    <div className="space-y-3">
      <div
        {...getRootProps()}
        className={`rounded-2xl p-4 text-center cursor-pointer transition-colors ${
          isDragActive
            ? 'bg-primary-50 shadow-[inset_0_0_0_1.5px_#2424FF]'
            : 'bg-lavender-50 shadow-[inset_0_0_0_1px_rgba(20,20,60,0.12)] hover:shadow-[inset_0_0_0_1px_rgba(20,20,60,0.3)]'
        }`}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-1.5 py-1">
          <Upload className="w-5 h-5 text-primary" />
          <p className="text-[13.5px] font-semibold text-ink">
            {isDragActive ? 'Drop files here' : 'Drop evidence, or click to choose'}
          </p>
          <p className="text-[12px] text-muted">
            PDF, DOCX, TXT · filed under {forWhole ? 'the whole audit' : `section ${selectedSection}`}
          </p>
        </div>
      </div>

      {pending.map((p) => (
        <div key={p.key} className="rounded-xl bg-lavender-50 px-3 py-2.5" aria-live="polite">
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
            <span className="text-[13px] text-ink truncate flex-1">{p.name}</span>
            <span className="text-[12px] text-muted tabular">
              {p.phase === 'uploading' ? `${Math.round(p.percent)}%` : 'Reading'}
            </span>
          </div>
          <div className="h-1 mt-2 bg-[rgba(20,20,60,0.07)] rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: p.phase === 'reading' ? '100%' : `${Math.max(4, p.percent)}%` }}
            />
          </div>
        </div>
      ))}

      {errors.map((e) => (
        <p key={e} className="form-notice form-error !text-[13px]">
          {e}
        </p>
      ))}

      {scopedDocuments.length > 0 && (
        <ul className="space-y-1.5">
          {scopedDocuments.map((doc) => {
            const canRemove = isAdmin || doc.uploadedById === user.id;
            return (
              <li key={doc.id} className="flex items-center gap-2 rounded-xl bg-white shadow-[inset_0_0_0_1px_rgba(20,20,60,0.1)] px-3 py-2">
                <FileText className="w-4 h-4 text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <a
                    href={`/api/documents/${doc.id}/file`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] font-medium text-ink truncate block hover:text-primary"
                    title={`Open ${doc.name}`}
                  >
                    {doc.name}
                  </a>
                  <p className="text-[11.5px] text-muted truncate">
                    {doc.sectionId === ALL_SECTIONS_ID ? 'Whole audit' : `Section ${doc.sectionId}`} ·{' '}
                    {doc.uploadedById === user.id ? 'you' : doc.uploadedByName}
                  </p>
                </div>
                <a
                  href={`/api/documents/${doc.id}/file`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-7 h-7 grid place-items-center rounded-full text-muted hover:text-primary"
                  aria-label={`Open ${doc.name}`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {canRemove && (
                  <button
                    onClick={() =>
                      removeDocument(doc.id).catch((err) =>
                        setErrors([err instanceof Error ? err.message : 'Could not remove it.'])
                      )
                    }
                    disabled={isStreaming}
                    className="w-7 h-7 grid place-items-center rounded-full text-muted hover:text-[#C4284F] hover:bg-[#FFF1F4] disabled:opacity-40"
                    aria-label={`Remove ${doc.name}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
