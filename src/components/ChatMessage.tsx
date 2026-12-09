'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ThreadMessage } from '@/context/AuditContext';
import { initials } from '@/lib/client/api';
import { stripChecklist } from '@/lib/client/stream';
import BeeLogo from './BeeLogo';

interface Props {
  message: ThreadMessage;
  currentUserId: string;
  currentUserName: string;
}

export default function ChatMessage({ message, currentUserId, currentUserName }: Props) {
  const isUser = message.role === 'user';

  // The hidden checklist block is for the app, not the reader
  const displayContent = stripChecklist(message.content);

  if (isUser) {
    const mine = !message.userId || message.userId === currentUserId;
    const name = mine ? 'You' : message.userName || 'Someone';
    return (
      <div className="flex justify-end gap-2.5 mb-5">
        <div className="max-w-[75%] min-w-0">
          {!mine && <p className="text-[12px] text-muted text-right mb-1">{name}</p>}
          <div
            className={`rounded-2xl rounded-br-md px-4 py-3 text-[14.5px] leading-relaxed whitespace-pre-wrap break-words ${
              mine ? 'bg-primary text-white' : 'bg-ink text-white'
            }`}
          >
            {displayContent}
          </div>
        </div>
        <span className="avatar w-8 h-8 text-[11px] mt-1" title={name}>
          {initials(mine ? currentUserName : message.userName || '?')}
        </span>
      </div>
    );
  }

  return (
    <div className="flex gap-2.5 mb-5">
      <div className="w-8 h-8 rounded-full bg-white shadow-control flex items-center justify-center shrink-0 mt-1">
        <BeeLogo size={22} />
      </div>
      <div className="max-w-[92%] min-w-0 bg-white rounded-2xl rounded-bl-md px-5 py-4 text-[14.5px] text-body shadow-tile">
        {displayContent ? (
          <div className="chat-markdown">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                // Wide tables scroll inside the bubble instead of stretching it
                table: ({ children }) => (
                  <div className="table-scroll">
                    <table>{children}</table>
                  </div>
                ),
              }}
            >
              {displayContent}
            </ReactMarkdown>
          </div>
        ) : message.isStreaming ? (
          <div className="flex items-center gap-2 py-1" aria-label="Working">
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce" />
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
          </div>
        ) : (
          <p className="text-muted italic">Working on it. This updates when the answer is saved.</p>
        )}
      </div>
    </div>
  );
}
