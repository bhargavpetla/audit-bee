'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Loader2,
  MessageSquareWarning,
  Search,
  Send,
  Square,
} from 'lucide-react';
import { useAudit, ThreadMessage } from '@/context/AuditContext';
import { ALL_SECTIONS_ID, ProgramSection } from '@/lib/types';
import { collectItems, countSections, findSection, normalizeItemId } from '@/lib/sections';
import { readChecklist, stripChecklist, streamChat } from '@/lib/client/stream';
import { api, formatDate, isOverdue } from '@/lib/client/api';
import { StatusPill } from './app/Progress';
import DocumentUploader from './DocumentUploader';

export default function AuditSetupPanel() {
  const {
    auditId,
    user,
    isAdmin,
    detail,
    guide,
    selectedSection,
    setSelectedSection,
    sectionOptions,
    scopedDocuments,
    assignmentFor,
    isStreaming,
    messages,
    addMessage,
    addLocalMessage,
    updateMessageById,
    startRun,
    endRun,
    registerAbort,
    stopRun,
    isCancelled,
    refresh,
    reloadMessages,
  } = useAudit();

  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  if (!detail || !guide) return null;

  const assignment = assignmentFor(selectedSection);
  const mine = assignment && assignment.assigneeId === user.id;
  const canSubmit = mine && ['assigned', 'in_progress', 'changes_requested'].includes(assignment.status);

  const totalItems = collectItems(guide.sections).length;
  const scopeItems =
    selectedSection === ALL_SECTIONS_ID
      ? totalItems
      : collectItems([findSection(guide.sections, selectedSection)].filter((s): s is ProgramSection => !!s))
          .length;

  /**
   * One request/response round trip, streamed into an assistant message.
   * `prefix` is text already shown in that message, so a follow-up pass
   * appends rather than replaces.
   */
  const streamPass = async (opts: {
    sectionId: string;
    thread: string;
    message: string;
    history: 'thread' | 'none';
    visible: boolean;
    targetMessageId: string;
    appendTo?: string;
    prefix?: string;
  }) => {
    const controller = new AbortController();
    registerAbort(controller);
    const prefix = opts.prefix || '';
    const result = await streamChat(
      auditId,
      {
        sectionId: opts.sectionId,
        thread: opts.thread,
        message: opts.message,
        history: opts.history,
        visible: opts.visible,
        appendTo: opts.appendTo,
      },
      controller.signal,
      (text) => updateMessageById(opts.targetMessageId, prefix + text)
    );
    const clean = stripChecklist(result.text);
    const suffix = result.aborted ? '\n\n_Stopped by the auditor._' : '';
    updateMessageById(opts.targetMessageId, prefix + clean + suffix);
    return { text: clean + suffix, items: readChecklist(result.text), aborted: result.aborted, serverId: result.serverId };
  };

  /**
   * Analyse one section and stream it into its own assistant message, then a
   * targeted second pass for any evidence item the model skipped. Returns the
   * verdicts produced, so a whole-guide run can report its coverage.
   */
  const analyseSection = async (
    sectionId: string,
    sectionLabel: string,
    thread: string,
    history: 'thread' | 'none'
  ): Promise<{ id: string; status: string }[]> => {
    const scope = sectionId === ALL_SECTIONS_ID ? guide.sections : [findSection(guide.sections, sectionId)].filter((s): s is ProgramSection => !!s);
    const expectedIds = collectItems(scope).map((i) => i.id);

    const text = `Please analyse my uploaded documents against the requirements for ${sectionLabel} and tell me what evidence is missing and how I can improve my submission.`;
    const stamp = Date.now();
    const userMessage: ThreadMessage = {
      id: `local-${stamp}-u-${sectionId}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
      userId: user.id,
      userName: user.name,
    };
    const assistantMessage: ThreadMessage = {
      id: `local-${stamp}-a-${sectionId}`,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
      isStreaming: true,
    };
    addMessage(userMessage);
    addMessage(assistantMessage);

    try {
      const first = await streamPass({
        sectionId,
        thread,
        message: text,
        history,
        visible: true,
        targetMessageId: assistantMessage.id,
      });
      const items = [...first.items];
      if (first.aborted) return items;

      // Long sections occasionally lose a few items on the way to the checklist
      // block. Ask for just those rather than leaving them unassessed.
      const seen = new Set(items.map((i) => normalizeItemId(i.id)));
      const unresolved = expectedIds.filter((id) => !seen.has(normalizeItemId(id)));

      if (unresolved.length > 0 && unresolved.length <= 40 && first.serverId) {
        const second = await streamPass({
          sectionId,
          thread,
          message: `These evidence items have no verdict yet: ${unresolved.join(', ')}. Give a ✅/⚠️/❌ bullet for each one under a "### Remaining items" heading, following the same rules, then the checklist block covering exactly these IDs. Nothing else.`,
          history: 'thread',
          visible: false,
          targetMessageId: assistantMessage.id,
          appendTo: first.serverId,
          prefix: first.text + '\n\n',
        });
        items.push(...second.items);
      }
      return items;
    } catch (err) {
      if (isCancelled() || (err as Error)?.name === 'AbortError') {
        updateMessageById(
          assistantMessage.id,
          `_Analysis of ${sectionLabel} was stopped by the auditor. Any verdicts above have been kept._`
        );
        return [];
      }
      const msg = err instanceof Error ? err.message : 'Unknown error';
      console.error('[Audit Bee] Analysis error:', err);
      updateMessageById(assistantMessage.id, `Sorry, an error occurred while analysing ${sectionLabel}: ${msg}`);
      return [];
    }
  };

  /**
   * Whole-guide runs are split one request per top-level section. A single
   * request covering every control point would have to emit hundreds of
   * findings and gets truncated long before it finishes.
   */
  const analyseWholeGuide = async () => {
    const covered = new Map<string, string>();
    const analysed: ProgramSection[] = [];

    for (let i = 0; i < guide.sections.length; i++) {
      if (isCancelled()) break;
      const section = guide.sections[i];
      setProgress({ done: i, total: guide.sections.length, label: `${section.id} ${section.title}` });
      const applied = await analyseSection(section.id, `Section ${section.id}, ${section.title}`, ALL_SECTIONS_ID, 'none');
      analysed.push(section);
      for (const item of applied) covered.set(item.id, item.status);
    }

    if (analysed.length === 0) return;
    addLocalMessage(buildCoverageMessage(analysed, covered, isCancelled()));
  };

  const handleAnalyse = async () => {
    if (!selectedSection || isStreaming) return;
    setStopping(false);
    setActionError('');
    startRun();
    try {
      if (selectedSection === ALL_SECTIONS_ID) {
        await analyseWholeGuide();
      } else {
        const label = sectionOptions.find((s) => s.id === selectedSection)?.label || selectedSection;
        await analyseSection(selectedSection, label, selectedSection, 'thread');
      }
    } finally {
      setProgress(null);
      setStopping(false);
      endRun();
      await refresh();
      // Keep the on-screen coverage summary; reload the stored conversation under it
      await reloadMessages();
    }
  };

  const handleStop = () => {
    setStopping(true);
    stopRun();
  };

  const submitForReview = async () => {
    if (!assignment) return;
    setSubmitting(true);
    setActionError('');
    try {
      await api(`/api/assignments/${assignment.id}`, { method: 'PATCH', json: { status: 'submitted' } });
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not submit it.');
    } finally {
      setSubmitting(false);
    }
  };

  const hasEvidence = scopedDocuments.length > 0;
  const lastMessageAt = messages.length ? messages[messages.length - 1].timestamp : null;

  return (
    <aside className="lg:w-[340px] xl:w-[360px] bg-white lg:border-r border-[rgba(20,20,60,0.09)] flex flex-col shrink-0 lg:overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-4 pb-4 border-b border-[rgba(20,20,60,0.09)]">
        <Link
          href={isAdmin ? `/admin/audits/${auditId}` : '/work'}
          className="text-btn text-[13px] mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isAdmin ? 'Audit overview' : 'My work'}
        </Link>
        <h1 className="text-[17px] font-bold tracking-[-0.02em] text-ink leading-snug">{detail.audit.name}</h1>
        <p className="text-[12.5px] text-muted mt-0.5 truncate" title={detail.audit.guideFileName}>
          {detail.audit.guideTitle}
        </p>
        {!isAdmin && (
          <p className="text-[12px] text-muted mt-2">
            You see only the parts of the guide assigned to you. The guide itself is read-only.
          </p>
        )}
      </div>

      <div className="flex-1 lg:overflow-y-auto px-5 py-4 space-y-5">
        {/* Assignment */}
        {assignment && (
          <section className="rounded-2xl bg-lavender-50 p-4 grid gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="kicker">{mine ? 'Your assignment' : `Assigned to ${assignment.assigneeName}`}</span>
              <StatusPill status={assignment.status} />
            </div>
            <p className="text-[14px] font-semibold text-ink leading-snug">
              <span className="text-muted tabular mr-1.5">{assignment.sectionId}</span>
              {assignment.sectionTitle}
            </p>
            {assignment.dueDate && (
              <p
                className={`text-[12.5px] inline-flex items-center gap-1.5 ${
                  isOverdue(assignment.dueDate) && assignment.status !== 'approved' ? 'text-verdict-missing font-semibold' : 'text-muted'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" /> Due {formatDate(assignment.dueDate)}
              </p>
            )}
            {assignment.status === 'changes_requested' && assignment.reviewNote && (
              <div className="form-notice form-error flex gap-2 !text-[13px]">
                <MessageSquareWarning className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{assignment.reviewNote}</span>
              </div>
            )}
            {assignment.instructions && (
              <p className="text-[13px] text-body leading-relaxed whitespace-pre-wrap">{assignment.instructions}</p>
            )}
            {canSubmit && (
              <button className="pill-btn mt-1 justify-center" onClick={submitForReview} disabled={submitting || isStreaming}>
                <Send className="w-4 h-4" />
                {submitting ? 'Submitting' : 'Submit for review'}
              </button>
            )}
            {mine && assignment.status === 'submitted' && (
              <p className="text-[12.5px] text-muted">
                Submitted. Your admin will approve it or send it back with a note. Changing the evidence now moves it
                back to in progress.
              </p>
            )}
            {mine && assignment.status === 'approved' && (
              <p className="text-[12.5px] text-muted">
                Approved. If you change the evidence or run a new check, it goes back to in progress and needs
                submitting again.
              </p>
            )}
            {actionError && <p className="form-notice form-error !text-[13px]">{actionError}</p>}
          </section>
        )}

        {/* Section picker */}
        <div className="space-y-2">
          <label htmlFor="section-picker" className="kicker block">
            Step 1 · Section
          </label>
          <select
            id="section-picker"
            className="field-input is-sm"
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            disabled={isStreaming}
            title={sectionOptions.find((s) => s.id === selectedSection)?.label || ''}
          >
            {!selectedSection && <option value="">Choose a section</option>}
            {isAdmin && (
              <option value={ALL_SECTIONS_ID}>
                All sections ({countSections(guide.sections)} controls, {totalItems} items)
              </option>
            )}
            {sectionOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {'  '.repeat(opt.depth)}
                {opt.label}
              </option>
            ))}
          </select>
          {selectedSection && (
            <p className="text-[12px] text-muted px-1">
              {selectedSection === ALL_SECTIONS_ID
                ? `${totalItems} evidence items across the whole guide, analysed one section at a time`
                : `${scopeItems} evidence item${scopeItems === 1 ? "" : "s"} in this section`}
            </p>
          )}
        </div>

        {/* Evidence */}
        {selectedSection && (
          <div className="space-y-2">
            <span className="kicker block">Step 2 · Evidence</span>
            <DocumentUploader />
          </div>
        )}

        {/* Analyse */}
        {selectedSection && (
          <div className="space-y-2">
            {isStreaming ? (
              <div className="flex gap-2">
                <div className="flex-1 flex items-center justify-center gap-2 bg-[rgba(20,20,60,0.06)] text-muted font-semibold h-12 rounded-full text-[14px]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {progress ? `Analysing ${Math.min(progress.done + 1, progress.total)} of ${progress.total}` : 'Analysing'}
                </div>
                <button
                  onClick={handleStop}
                  disabled={stopping}
                  className="btn btn-danger !h-12 !px-4"
                  title="Stop the analysis and keep what has been assessed so far"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  {stopping ? 'Stopping' : 'Stop'}
                </button>
              </div>
            ) : (
              <button
                onClick={handleAnalyse}
                disabled={!hasEvidence}
                className="btn btn-primary btn-block"
                title={hasEvidence ? '' : 'Upload evidence for this section first'}
              >
                <Search className="w-4 h-4" />
                {selectedSection === ALL_SECTIONS_ID ? 'Analyse all control points' : 'Analyse my documents'}
              </button>
            )}
            {!hasEvidence && !isStreaming && (
              <p className="text-[12px] text-muted px-1">Upload evidence for this section to run a check.</p>
            )}
            {progress && (
              <div className="space-y-1">
                <div className="h-1.5 bg-[rgba(20,20,60,0.07)] rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
                </div>
                <p className="text-[12px] text-muted truncate">{progress.label}</p>
              </div>
            )}
            {lastMessageAt && !isStreaming && (
              <p className="text-[12px] text-muted px-1">Last activity on this section {formatDate(lastMessageAt)}</p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function buildCoverageMessage(
  sections: ProgramSection[],
  covered: Map<string, string>,
  stopped = false
): ThreadMessage {
  // The model reproduces IDs loosely ("1.2-e1", "1.2 - E1"), matched the same
  // way the checklist merge does
  const coveredByKey = new Map<string, string>();
  for (const [id, status] of covered) coveredByKey.set(normalizeItemId(id), status);

  const tallyOf = (roots: ProgramSection[]) => {
    const t = { provided: 0, partial: 0, missing: 0, unassessed: [] as string[] };
    for (const item of collectItems(roots)) {
      const status = coveredByKey.get(normalizeItemId(item.id));
      if (status === 'provided') t.provided++;
      else if (status === 'partial') t.partial++;
      else if (status === 'missing') t.missing++;
      else t.unassessed.push(item.id);
    }
    return t;
  };

  const overall = tallyOf(sections);
  const total = overall.provided + overall.partial + overall.missing + overall.unassessed.length;
  const assessed = total - overall.unassessed.length;
  const readiness =
    overall.missing === 0 && overall.partial === 0
      ? 'STRONG'
      : overall.provided >= overall.missing
        ? 'PARTIAL'
        : 'INSUFFICIENT';

  const lines = [
    stopped ? `## Coverage so far (run stopped)` : `## Whole-guide coverage`,
    ``,
    `**Readiness: ${readiness}**: ${overall.provided} provided · ${overall.partial} partial · ${overall.missing} missing of ${total} evidence items, across ${sections.length} section${sections.length === 1 ? '' : 's'} and ${countSections(sections)} control points.`,
    ``,
    `| Section | ✅ | ⚠️ | ❌ | Not assessed |`,
    `| --- | ---: | ---: | ---: | ---: |`,
  ];

  for (const section of sections) {
    const t = tallyOf([section]);
    const title = section.title.length > 38 ? section.title.slice(0, 37) + '…' : section.title;
    lines.push(`| ${section.id} ${title} | ${t.provided} | ${t.partial} | ${t.missing} | ${t.unassessed.length} |`);
  }
  lines.push(
    `| **Total** | **${overall.provided}** | **${overall.partial}** | **${overall.missing}** | **${overall.unassessed.length}** |`
  );

  if (overall.unassessed.length > 0) {
    lines.push(
      ``,
      `${assessed} of ${total} items came back with a verdict. The rest were not returned by the model. Re-run those sections on their own, or ask about them directly: ${overall.unassessed.slice(0, 25).join(', ')}${overall.unassessed.length > 25 ? ', …' : ''}`
    );
  }

  return {
    id: `local-${Date.now()}-coverage`,
    role: 'assistant',
    content: lines.join('\n'),
    timestamp: new Date().toISOString(),
  };
}
