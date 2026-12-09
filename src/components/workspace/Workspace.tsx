'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AuditProvider, useAudit } from '@/context/AuditContext';
import { useUser } from '@/components/app/UserContext';
import AuditSetupPanel from '@/components/AuditSetupPanel';
import ChatPanel from '@/components/ChatPanel';
import ContextPanel from '@/components/ContextPanel';

/**
 * The working view of one audit. Admins see the whole guide; team members only
 * the sections assigned to them (the server sends nothing else).
 */
export default function Workspace({ auditId, initialSection }: { auditId: string; initialSection: string }) {
  const user = useUser();
  return (
    <AuditProvider auditId={auditId} user={user} initialSection={initialSection}>
      <WorkspaceBody />
    </AuditProvider>
  );
}

function WorkspaceBody() {
  const { detail, loadError, isAdmin } = useAudit();

  if (!detail) {
    return loadError ? (
      <div className="container-hive py-10">
        <div className="card p-8 max-w-xl">
          <p className="form-notice form-error mb-4">{loadError}</p>
          <Link href={isAdmin ? '/admin' : '/work'} className="pill-btn">
            <ArrowLeft className="w-4 h-4" /> {isAdmin ? 'All audits' : 'My work'}
          </Link>
        </div>
      </div>
    ) : (
      <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-64px)]" aria-busy="true">
        <div className="lg:w-[360px] p-5 grid gap-4 content-start bg-white">
          <div className="skeleton h-16" />
          <div className="skeleton h-28" />
          <div className="skeleton h-12" />
        </div>
        <div className="flex-1 p-6 grid gap-4 content-start">
          <div className="skeleton h-24 max-w-3xl" />
          <div className="skeleton h-48 max-w-3xl" />
        </div>
        <div className="lg:w-[420px] p-5 grid gap-3 content-start bg-white">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-16" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-64px)] lg:overflow-hidden">
      <AuditSetupPanel />
      <ChatPanel />
      <ContextPanel />
    </div>
  );
}
