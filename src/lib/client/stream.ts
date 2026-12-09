'use client';

export interface ChatRequest {
  sectionId: string;
  thread: string;
  message: string;
  history: 'thread' | 'none';
  /** false for prompts the app writes itself, such as a follow-up for skipped items */
  visible?: boolean;
  /** Append the answer to this stored assistant message instead of starting a new one */
  appendTo?: string;
}

export interface StreamResult {
  /** Everything streamed, including the hidden checklist block */
  text: string;
  /** The stored assistant message the answer went into */
  serverId: string | null;
  aborted: boolean;
}

/**
 * Send one message about a section and stream the answer. The server stores
 * the exchange and the verdicts itself; this only shows it as it arrives.
 */
export async function streamChat(
  auditId: string,
  body: ChatRequest,
  signal: AbortSignal,
  onText: (textSoFar: string) => void
): Promise<StreamResult> {
  const res = await fetch(`/api/audits/${auditId}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify(body),
  });

  if (res.status === 401) {
    window.location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
    throw new Error('Your session has ended. Sign in again.');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }

  const serverId = res.headers.get('X-Message-Id');
  const reader = res.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let text = '';
  let aborted = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      onText(text);
    }
  } catch (err) {
    // Stopping mid-stream is not a failure: keep what arrived
    if ((err as Error)?.name !== 'AbortError') throw err;
    aborted = true;
  }
  return { text, serverId, aborted };
}

export const CHECKLIST_BLOCK = /<!--CHECKLIST_UPDATE:([\s\S]*?)-->/;

/**
 * The answer without its machine-readable block. Also drops a block still
 * being streamed, and the "Checklist update" heading the model sometimes
 * writes above the block, which would otherwise end the answer empty.
 */
export function stripChecklist(text: string) {
  return text
    .replace(/<!--CHECKLIST_UPDATE:[\s\S]*?-->/g, '')
    .replace(/<!--CHECKLIST_UPDATE:[\s\S]*$/, '')
    .trim()
    .replace(/(?:^|\n)[ \t]*#{1,6}[ \t]*\**[ \t]*checklist update[ \t]*\**:?[ \t]*$/i, '')
    .trim();
}

/** The verdicts the model returned, read only to see what it covered */
export function readChecklist(text: string): { id: string; status: string }[] {
  const match = text.match(CHECKLIST_BLOCK);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[1].trim());
    return Array.isArray(parsed.items) ? parsed.items : [];
  } catch {
    return [];
  }
}
