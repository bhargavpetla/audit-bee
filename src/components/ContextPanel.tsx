'use client';

import { useState } from 'react';
import { ClipboardList, ExternalLink, FileText, Info } from 'lucide-react';
import { useAudit } from '@/context/AuditContext';
import { ProgramSection, ALL_SECTIONS_ID } from '@/lib/types';
import { collectItems, findSection, tallyItems } from '@/lib/sections';
import EvidenceChecklist from './EvidenceChecklist';
import ReportDownload from './ReportDownload';

export default function ContextPanel() {
  const { detail, guide, isAdmin, selectedSection, scopedDocuments } = useAudit();
  const [activeTab, setActiveTab] = useState<'checklist' | 'documents'>('checklist');

  const showingAll = selectedSection === ALL_SECTIONS_ID;

  // The checklist renders a list of roots: the whole guide, or the one section
  const checklistSections: ProgramSection[] = !guide
    ? []
    : showingAll
      ? guide.sections
      : [findSection(guide.sections, selectedSection)].filter((s): s is ProgramSection => !!s);

  return (
    <aside className="lg:w-[380px] xl:w-[420px] 2xl:w-[480px] bg-white lg:border-l border-[rgba(20,20,60,0.09)] flex flex-col shrink-0 lg:overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-4 pb-3 border-b border-[rgba(20,20,60,0.09)] shrink-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-[15px] font-bold text-ink">
            {showingAll ? 'Whole guide' : selectedSection ? `Section ${selectedSection}` : 'Checklist'}
          </h2>
          {isAdmin && detail && guide && (
            <ReportDownload
              auditId={detail.audit.id}
              auditName={detail.audit.name}
              guideTitle={detail.audit.guideTitle}
              guideFileName={detail.audit.guideFileName}
              tally={tallyItems(collectItems(guide.sections))}
            />
          )}
        </div>

        <div className="tabs" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === 'checklist'}
            onClick={() => setActiveTab('checklist')}
            className={`tab ${activeTab === 'checklist' ? 'is-active' : ''}`}
          >
            <ClipboardList className="w-4 h-4" />
            Evidence checklist
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'documents'}
            onClick={() => setActiveTab('documents')}
            className={`tab ${activeTab === 'documents' ? 'is-active' : ''}`}
          >
            <FileText className="w-4 h-4" />
            Documents ({scopedDocuments.length})
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 lg:overflow-y-auto px-5 py-4">
        {activeTab === 'checklist' ? (
          checklistSections.length > 0 ? (
            <EvidenceChecklist sections={checklistSections} collapsible={showingAll} />
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-12">
              <Info className="w-8 h-8 text-muted/50 mb-3" />
              <p className="text-[14px] text-muted">Choose a section to see what evidence it needs.</p>
            </div>
          )
        ) : scopedDocuments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="w-8 h-8 text-muted/50 mb-3" />
            <p className="text-[14px] text-muted">No evidence for this section yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {scopedDocuments.map((doc) => (
              <article key={doc.id} className="rounded-2xl bg-lavender-50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-[13.5px] font-semibold text-ink truncate">{doc.name}</span>
                  <a
                    href={`/api/documents/${doc.id}/file`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto text-btn text-[12.5px] shrink-0"
                  >
                    Open <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <p className="text-[12.5px] text-muted leading-relaxed line-clamp-6 whitespace-pre-wrap">
                  {doc.preview}
                  {doc.chars > doc.preview.length ? '…' : ''}
                </p>
                <p className="text-[11.5px] text-muted mt-2 tabular">
                  {doc.chars.toLocaleString()} characters read ·{' '}
                  {doc.sectionId === ALL_SECTIONS_ID ? 'whole audit' : `section ${doc.sectionId}`} · {doc.uploadedByName}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
