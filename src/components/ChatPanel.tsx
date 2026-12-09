'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, Square, Users } from 'lucide-react';
import { useAudit, ThreadMessage } from '@/context/AuditContext';
import { stripChecklist, streamChat } from '@/lib/client/stream';
import { ALL_SECTIONS_ID } from '@/lib/types';
import ChatMessage from './ChatMessage';
import BeeLogo from './BeeLogo';

export default function ChatPanel() {
  const {
    auditId,
    user,
    isAdmin,
    guide,
    messages,
    isStreaming,
    selectedSection,
    sectionOptions,
    scopedDocuments,
    assignmentFor,
    addMessage,
    updateLastAssistantMessage,
    startRun,
    endRun,
    registerAbort,
    stopRun,
    isCancelled,
    refresh,
    reloadMessages,
  } = useAudit();

  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const lastCountRef = useRef(0);

  // Follow new messages inside the chat pane only. scrollIntoView would also
  // scroll the window, which on phones throws the page down to the chat.
  // Background refreshes don't move a reader who has scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const grew = messages.length > lastCountRef.current;
    lastCountRef.current = messages.length;
    if (grew || pinnedRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) pinnedRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isStreaming || !selectedSection || !guide) return;

    setInput('');
    setError('');
    const stamp = Date.now();
    const userMessage: ThreadMessage = {
      id: `local-${stamp}-u`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
      userId: user.id,
      userName: user.name,
    };
    addMessage(userMessage);
    addMessage({ id: `local-${stamp}-a`, role: 'assistant', content: '', timestamp: new Date().toISOString(), isStreaming: true });
    startRun();

    const controller = new AbortController();
    registerAbort(controller);

    try {
      const result = await streamChat(
        auditId,
        { sectionId: selectedSection, thread: selectedSection, message: text, history: 'thread' },
        controller.signal,
        (soFar) => updateLastAssistantMessage(soFar)
      );
      updateLastAssistantMessage(
        stripChecklist(result.text) + (result.aborted ? '\n\n_Stopped by the auditor._' : '')
      );
    } catch (err) {
      updateLastAssistantMessage(
        isCancelled() || (err as Error)?.name === 'AbortError'
          ? '_Stopped by the auditor._'
          : `Sorry, an error occurred: ${err instanceof Error ? err.message : 'please try again'}.`
      );
    } finally {
      endRun();
      await refresh();
      await reloadMessages();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const sectionLabel =
    selectedSection === ALL_SECTIONS_ID
      ? 'All sections'
      : sectionOptions.find((s) => s.id === selectedSection)?.label || selectedSection;
  const assignment = assignmentFor(selectedSection);
  const sharedWith = assignment
    ? assignment.assigneeId === user.id
      ? 'Shared with your admin'
      : `Shared with ${assignment.assigneeName}`
    : isAdmin
      ? 'Admins only'
      : '';

  return (
    <section className="flex-1 flex flex-col min-w-0 min-h-[70vh] lg:min-h-0 bg-page">
      {/* Header */}
      <div className="bg-white border-b border-[rgba(20,20,60,0.09)] px-5 sm:px-6 h-14 flex items-center gap-3 shrink-0">
        <BeeLogo size={28} />
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold text-ink truncate">{sectionLabel || 'Audit Bee'}</h2>
          {sharedWith && (
            <p className="text-[12px] text-muted inline-flex items-center gap-1">
              <Users className="w-3 h-3" /> {sharedWith}
            </p>
          )}
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-[1100px] mx-auto">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center min-h-[50vh]">
              <BeeLogo size={64} className="mb-4" />
              <h3 className="text-[20px] font-bold tracking-[-0.02em] text-ink mb-2">
                {selectedSection ? 'Ready when you are' : 'Welcome to Audit Bee'}
              </h3>
              <p className="text-[15px] text-muted max-w-md leading-relaxed">
                {!selectedSection
                  ? 'Choose a section on the left to start.'
                  : scopedDocuments.length === 0
                    ? 'Upload evidence for this section, then press Analyse. You can also ask a question, or record what you saw in a live review.'
                    : 'Press Analyse to check the evidence against the guide, or ask a question about this section.'}
              </p>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} currentUserId={user.id} currentUserName={user.name} />
              ))}
            </>
          )}
        </div>
      </div>

      {/* Input */}
      <div className="border-t border-[rgba(20,20,60,0.09)] bg-white px-4 sm:px-6 py-4 shrink-0">
        <div className="max-w-[1100px] mx-auto">
          {error && <p className="form-notice form-error mb-2">{error}</p>}
          <div className="flex items-end gap-3 bg-white rounded-2xl px-4 py-3 shadow-[inset_0_0_0_1px_rgba(20,20,60,0.15)] focus-within:shadow-[inset_0_0_0_1.5px_#2424FF,0_0_0_4px_rgba(36,36,255,0.12)] transition-shadow">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                !selectedSection
                  ? 'Choose a section first'
                  : 'Ask a question, or record a live-review observation ("I saw the evidence, this is met")'
              }
              aria-label="Message"
              disabled={!selectedSection || isStreaming || !guide}
              rows={1}
              className="flex-1 bg-transparent resize-none text-[15px] text-ink placeholder:text-muted focus:outline-none disabled:opacity-50 max-h-32"
              style={{ minHeight: '24px' }}
            />
            {isStreaming ? (
              <button
                onClick={stopRun}
                title="Stop"
                aria-label="Stop"
                className="w-10 h-10 rounded-full bg-[#C4284F] hover:bg-[#A51E40] flex items-center justify-center transition-colors shrink-0"
              >
                <Square className="w-3.5 h-3.5 text-white fill-current" />
              </button>
            ) : (
              <button
                onClick={sendMessage}
                disabled={!input.trim() || !selectedSection || !guide}
                aria-label="Send"
                className="w-10 h-10 rounded-full bg-primary hover:bg-primary-hover disabled:bg-[rgba(20,20,60,0.12)] disabled:cursor-not-allowed flex items-center justify-center transition-colors shrink-0"
              >
                <Send className="w-4 h-4 text-white" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
