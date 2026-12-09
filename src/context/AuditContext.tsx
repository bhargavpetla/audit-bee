'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client/api';
import { findSection, pathTo } from '@/lib/sections';
import {
  ALL_SECTIONS_ID,
  Assignment,
  AuditDetail,
  ChatMessage,
  DocumentInfo,
  ParsedGuide,
  SessionUser,
  StoredMessage,
} from '@/lib/types';

/** A message as the workspace shows it: stored ones carry their author */
export type ThreadMessage = ChatMessage & {
  userId?: string | null;
  userName?: string | null;
};

interface AuditContextType {
  auditId: string;
  user: SessionUser;
  isAdmin: boolean;

  detail: AuditDetail | null;
  loadError: string;
  /** The sections this person may see, in the shape the panels already use */
  guide: ParsedGuide | null;

  selectedSection: string;
  setSelectedSection: (id: string) => void;
  /** Every option for the section picker, in guide order */
  sectionOptions: { id: string; label: string; depth: number }[];

  /** All documents visible to this person */
  documents: DocumentInfo[];
  /** The documents that feed an analysis of the selected section */
  scopedDocuments: DocumentInfo[];
  addDocument: (doc: DocumentInfo) => void;
  removeDocument: (id: string) => Promise<void>;

  /** The assignment covering a section, if any */
  assignmentFor: (sectionId: string) => Assignment | undefined;

  messages: ThreadMessage[];
  addMessage: (msg: ThreadMessage) => void;
  updateMessageById: (id: string, content: string) => void;
  updateLastAssistantMessage: (content: string) => void;
  /** Messages kept on screen only (e.g. a whole-guide coverage summary) */
  addLocalMessage: (msg: ThreadMessage) => void;

  isStreaming: boolean;
  startRun: () => void;
  endRun: () => void;
  registerAbort: (controller: AbortController | null) => void;
  stopRun: () => void;
  isCancelled: () => boolean;

  /** Reload verdicts, assignments and documents from the server */
  refresh: () => Promise<void>;
  reloadMessages: () => Promise<void>;
}

const AuditContext = createContext<AuditContextType | null>(null);

/** Does a document filed under `docSection` feed an analysis of `scope`? */
export function documentApplies(
  sections: AuditDetail['sections'],
  docSection: string,
  scope: string
): boolean {
  if (scope === ALL_SECTIONS_ID || docSection === ALL_SECTIONS_ID) return true;
  const docPath = pathTo(sections, docSection);
  // Filed above everything this person can see: shared context for all of it
  if (docPath.length === 0) return true;
  return pathTo(sections, scope).includes(docSection) || docPath.includes(scope);
}

export function AuditProvider({
  auditId,
  user,
  initialSection,
  children,
}: {
  auditId: string;
  user: SessionUser;
  initialSection: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const isAdmin = user.role === 'admin';
  const [detail, setDetail] = useState<AuditDetail | null>(null);
  const [loadError, setLoadError] = useState('');
  const [selectedSection, setSelectedState] = useState('');
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [localMessages, setLocalMessages] = useState<ThreadMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const cancelledRef = useRef(false);
  const streamingRef = useRef(false);
  const threadRef = useRef('');

  // ---------- loading ----------

  const refresh = useCallback(async () => {
    try {
      const d = await api<AuditDetail>(`/api/audits/${auditId}`);
      setDetail(d);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load this audit.');
    }
  }, [auditId]);

  const reloadMessages = useCallback(async () => {
    const thread = threadRef.current;
    if (!thread) {
      setMessages([]);
      return;
    }
    try {
      const data = await api<{ messages: StoredMessage[] }>(
        `/api/audits/${auditId}/messages?thread=${encodeURIComponent(thread)}`
      );
      // Ignore an answer for a thread the person has already left
      if (threadRef.current === thread && !streamingRef.current) setMessages(data.messages);
    } catch {
      /* a failed poll leaves the conversation as it was */
    }
  }, [auditId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Choose the first section once the audit is loaded
  useEffect(() => {
    if (!detail || selectedSection) return;
    const valid = (id: string) =>
      (id === ALL_SECTIONS_ID && isAdmin) || !!findSection(detail.sections, id);
    const first = isAdmin ? ALL_SECTIONS_ID : detail.sections[0]?.id || '';
    setSelectedState(initialSection && valid(initialSection) ? initialSection : first);
  }, [detail, selectedSection, initialSection, isAdmin]);

  // Each section has its own conversation
  useEffect(() => {
    threadRef.current = selectedSection;
    setMessages([]);
    setLocalMessages([]);
    reloadMessages();
  }, [selectedSection, reloadMessages]);

  // Others work at the same time: pick up their verdicts and messages
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible' || streamingRef.current) return;
      refresh();
      reloadMessages();
    }, 20_000);
    return () => clearInterval(t);
  }, [refresh, reloadMessages]);

  const setSelectedSection = useCallback(
    (id: string) => {
      setSelectedState(id);
      router.replace(`/audits/${auditId}${id ? `?section=${encodeURIComponent(id)}` : ''}`, {
        scroll: false,
      });
    },
    [auditId, router]
  );

  // ---------- run control ----------

  const startRun = useCallback(() => {
    cancelledRef.current = false;
    streamingRef.current = true;
    setIsStreaming(true);
  }, []);

  const endRun = useCallback(() => {
    abortRef.current = null;
    streamingRef.current = false;
    setIsStreaming(false);
  }, []);

  const registerAbort = useCallback((controller: AbortController | null) => {
    abortRef.current = controller;
  }, []);

  const stopRun = useCallback(() => {
    cancelledRef.current = true;
    abortRef.current?.abort();
  }, []);

  const isCancelled = useCallback(() => cancelledRef.current, []);

  // ---------- messages ----------

  const addMessage = useCallback((msg: ThreadMessage) => {
    setMessages((prev) => [...prev, msg]);
  }, []);

  const addLocalMessage = useCallback((msg: ThreadMessage) => {
    setLocalMessages((prev) => [...prev, msg]);
  }, []);

  const updateMessageById = useCallback((id: string, content: string) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content } : m)));
  }, []);

  const updateLastAssistantMessage = useCallback((content: string) => {
    setMessages((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i >= 0; i--) {
        if (next[i].role === 'assistant') {
          next[i] = { ...next[i], content };
          break;
        }
      }
      return next;
    });
  }, []);

  // ---------- documents ----------

  const addDocument = useCallback((doc: DocumentInfo) => {
    setDetail((d) => (d ? { ...d, documents: [...d.documents, doc] } : d));
  }, []);

  const removeDocument = useCallback(
    async (id: string) => {
      await api(`/api/documents/${id}`, { method: 'DELETE' });
      setDetail((d) => (d ? { ...d, documents: d.documents.filter((x) => x.id !== id) } : d));
    },
    []
  );

  // ---------- derived ----------

  const guide = useMemo<ParsedGuide | null>(
    () => (detail ? { title: detail.audit.guideTitle, sections: detail.sections } : null),
    [detail]
  );

  const sectionOptions = useMemo(() => {
    if (!detail) return [];
    const out: { id: string; label: string; depth: number }[] = [];
    const walk = (list: AuditDetail['sections'], depth: number) => {
      for (const s of list) {
        out.push({ id: s.id, label: `${s.id} · ${s.title}`, depth });
        if (s.children) walk(s.children, depth + 1);
      }
    };
    walk(detail.sections, 0);
    return out;
  }, [detail]);

  const documents = useMemo(() => detail?.documents || [], [detail]);
  const scopedDocuments = useMemo(
    () =>
      detail && selectedSection
        ? documents.filter((d) => documentApplies(detail.sections, d.sectionId, selectedSection))
        : [],
    [detail, documents, selectedSection]
  );

  const assignmentFor = useCallback(
    (sectionId: string) => {
      if (!detail || sectionId === ALL_SECTIONS_ID) return undefined;
      const path = pathTo(detail.sections, sectionId);
      return detail.assignments.find((a) => path.includes(a.sectionId));
    },
    [detail]
  );

  const allMessages = useMemo(() => [...messages, ...localMessages], [messages, localMessages]);

  return (
    <AuditContext.Provider
      value={{
        auditId,
        user,
        isAdmin,
        detail,
        loadError,
        guide,
        selectedSection,
        setSelectedSection,
        sectionOptions,
        documents,
        scopedDocuments,
        addDocument,
        removeDocument,
        assignmentFor,
        messages: allMessages,
        addMessage,
        updateMessageById,
        updateLastAssistantMessage,
        addLocalMessage,
        isStreaming,
        startRun,
        endRun,
        registerAbort,
        stopRun,
        isCancelled,
        refresh,
        reloadMessages,
      }}
    >
      {children}
    </AuditContext.Provider>
  );
}

export function useAudit() {
  const ctx = useContext(AuditContext);
  if (!ctx) throw new Error('useAudit must be used within AuditProvider');
  return ctx;
}
