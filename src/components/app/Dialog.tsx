'use client';

import { ReactNode, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/** A plain white dialog with a working close in every state */
export default function Dialog({
  title,
  subtitle,
  onClose,
  children,
  width = 'max-w-md',
}: {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  width?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(18,19,32,0.35)] p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`card fade-up w-full ${width} p-6 max-h-[90vh] overflow-y-auto`}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink">{title}</h2>
            {subtitle && <p className="text-[14px] text-muted mt-1">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 -mr-2 -mt-1 grid place-items-center rounded-full text-muted hover:text-ink hover:bg-[rgba(20,20,60,0.06)]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
